package session

import (
	"context"
	"errors"
	"slices"
	"sync"
	"testing"
	"time"

	"github.com/coinbaselarper/opendesk/host/internal/media"
)

type writtenPacket struct {
	timestamp uint32
	last      bool
	at        time.Time
}

type fakeWriter struct {
	lock    sync.Mutex
	packets []writtenPacket
	err     error
}

func (f *fakeWriter) write(_ []byte, timestamp uint32, last bool) error {
	f.lock.Lock()
	defer f.lock.Unlock()
	if f.err != nil {
		return f.err
	}
	f.packets = append(f.packets, writtenPacket{timestamp, last, time.Now()})
	return nil
}

func (f *fakeWriter) fail(err error) {
	f.lock.Lock()
	defer f.lock.Unlock()
	f.err = err
}

func (f *fakeWriter) written() []writtenPacket {
	f.lock.Lock()
	defer f.lock.Unlock()
	return slices.Clone(f.packets)
}

func (f *fakeWriter) frames() []uint32 {
	var timestamps []uint32
	for _, packet := range f.written() {
		if packet.last {
			timestamps = append(timestamps, packet.timestamp)
		}
	}
	return timestamps
}

func testPipeline(writer packetWriter) *pipeline {
	return newPipeline(writer, newKeyframeRequests(), func() int { return 10_000 }, func(media.Size, bool) {})
}

func frameAt(keyframe bool, capturedAt time.Time) media.Frame {
	return media.Frame{Data: annexB(keyframe, 100), Keyframe: keyframe, CapturedAt: capturedAt, Size: media.Size{Width: 1, Height: 1}}
}

func (p *pipeline) flush(t *testing.T) {
	t.Helper()
	for frame, ok := p.next(); ok; frame, ok = p.next() {
		if err := p.send(t.Context(), frame); err != nil {
			t.Fatal(err)
		}
	}
}

func asked(requests *keyframeRequests) bool { return len(requests.wanted) > 0 }

func TestTimestampsFollowCaptureTime(t *testing.T) {
	writer, start := &fakeWriter{}, time.Now()
	pipeline := testPipeline(writer)
	for index, offset := range []time.Duration{0, 10, 25, 25, 1000} {
		pipeline.deliver(frameAt(index == 0, start.Add(offset*time.Millisecond)))
		pipeline.flush(t)
	}
	frames := writer.frames()
	if len(frames) != 5 {
		t.Fatalf("sent %d frames", len(frames))
	}
	for index, want := range []uint32{0, 900, 2250, 2251, 90_000} {
		if got := frames[index] - frames[0]; got != want {
			t.Errorf("frame %d is %d ticks after the first, want %d", index, got, want)
		}
	}
}

func TestOverflowDropsEverythingUntilAKeyframe(t *testing.T) {
	writer, now := &fakeWriter{}, time.Now()
	pipeline := testPipeline(writer)
	pipeline.deliver(frameAt(false, now))
	if !asked(pipeline.keyframes) {
		t.Fatal("a stream that starts without a keyframe did not ask for one")
	}
	pipeline.deliver(frameAt(true, now))
	if asked(pipeline.keyframes) {
		t.Fatal("a keyframe did not satisfy the request")
	}
	pipeline.flush(t)
	for range maxQueuedFrames + 1 {
		pipeline.deliver(frameAt(false, now))
	}
	if !asked(pipeline.keyframes) {
		t.Fatal("dropping frames did not ask for a keyframe")
	}
	pipeline.deliver(frameAt(false, now))
	pipeline.flush(t)
	if frames := writer.frames(); len(frames) != 1 {
		t.Fatalf("sent %d frames, some could not be decoded", len(frames))
	}
	pipeline.deliver(frameAt(true, now))
	pipeline.deliver(frameAt(false, now))
	pipeline.flush(t)
	if frames := writer.frames(); len(frames) != 3 {
		t.Fatalf("sent %d frames after recovering", len(frames))
	}
}

func TestKeyframeReplacesQueuedFrames(t *testing.T) {
	writer, now := &fakeWriter{}, time.Now()
	pipeline := testPipeline(writer)
	pipeline.deliver(frameAt(true, now))
	pipeline.deliver(frameAt(false, now.Add(time.Millisecond)))
	pipeline.deliver(frameAt(true, now.Add(20*time.Millisecond)))
	pipeline.flush(t)
	if frames := writer.frames(); len(frames) != 1 {
		t.Fatalf("sent %d frames instead of only the newest keyframe", len(frames))
	}
}

func TestFailedWritesAskForAKeyframe(t *testing.T) {
	writer := &fakeWriter{}
	pipeline := testPipeline(writer)
	ctx, cancel := context.WithCancel(t.Context())
	defer cancel()
	go pipeline.run(ctx)
	writer.fail(errors.New("no route"))
	pipeline.deliver(frameAt(true, time.Now()))
	eventually(t, "a keyframe request", func() bool { return asked(pipeline.keyframes) })
	writer.fail(nil)
	pipeline.deliver(frameAt(true, time.Now()))
	eventually(t, "recovery", func() bool { return len(writer.frames()) == 1 })
}

func TestLargeFramesAreSpreadButBounded(t *testing.T) {
	writer := &fakeWriter{}
	pipeline := testPipeline(writer)
	frame := frameAt(true, time.Now())
	frame.Data = annexB(true, 300_000)
	pipeline.deliver(frame)
	pipeline.flush(t)
	packets := writer.written()
	first, burst, last := packets[0].at, packets[burstPackets-1].at, packets[len(packets)-1].at
	if burst.Sub(first) > maxFrameSpread/2 || last.Sub(first) < maxFrameSpread/2 {
		t.Fatalf("first burst took %s and the frame %s", burst.Sub(first), last.Sub(first))
	}
	small := packedFrame{payloads: make([][]byte, burstPackets), bytes: 30_000}
	if pause := pipeline.burstPause(small); pause != 0 {
		t.Fatalf("an ordinary frame waits %s", pause)
	}
}

func TestSizeChangesAreAnnounced(t *testing.T) {
	type change struct {
		size  media.Size
		first bool
	}
	var changes []change
	pipeline := newPipeline(&fakeWriter{}, newKeyframeRequests(), func() int { return 1000 },
		func(size media.Size, first bool) { changes = append(changes, change{size, first}) })
	small, large := media.Size{Width: 640, Height: 480}, media.Size{Width: 1920, Height: 1080}
	for _, size := range []media.Size{small, small, large} {
		pipeline.deliver(media.Frame{Data: annexB(true, 10), Keyframe: true, Size: size, CapturedAt: time.Now()})
	}
	if !slices.Equal(changes, []change{{small, true}, {large, false}}) {
		t.Fatalf("announced %+v", changes)
	}
}

func TestStatsCoverOneInterval(t *testing.T) {
	counters := &pipelineCounters{}
	counters.frames.Store(30)
	counters.bytes.Store(125_000)
	counters.encodeTime.Store(int64(90 * time.Millisecond))
	stats := counters.take(500 * time.Millisecond)
	if stats.FPS != 60 || stats.Kbps != 2000 || stats.EncodeMs != 3 {
		t.Fatalf("measured %+v", stats)
	}
	if stats := counters.take(time.Second); stats.FPS != 0 || stats.EncodeMs != 0 {
		t.Fatalf("counters were not reset: %+v", stats)
	}
}
