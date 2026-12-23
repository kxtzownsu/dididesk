//go:build darwin

package darwin

import (
	"sync"
	"testing"
	"time"

	"github.com/coinbaselarper/opendesk/host/internal/media"
	"github.com/coinbaselarper/opendesk/host/internal/media/darwin/decoder"
)

const (
	unitTypeIDR      = 5
	unitTypeSequence = 7
	unitTypePicture  = 8
)

type recorder struct {
	mutex  sync.Mutex
	frames []media.Frame
}

func (r *recorder) deliver(frame media.Frame) {
	r.mutex.Lock()
	defer r.mutex.Unlock()
	r.frames = append(r.frames, frame)
}

func (r *recorder) count() int {
	r.mutex.Lock()
	defer r.mutex.Unlock()
	return len(r.frames)
}

func (r *recorder) since(index int) []media.Frame {
	r.mutex.Lock()
	defer r.mutex.Unlock()
	return append([]media.Frame(nil), r.frames[index:]...)
}

func (r *recorder) waitForCount(t *testing.T, count int) {
	t.Helper()
	deadline := time.Now().Add(30 * time.Second)
	for r.count() < count {
		if time.Now().After(deadline) {
			t.Fatalf("got %d frames, want %d", r.count(), count)
		}
		time.Sleep(time.Millisecond)
	}
}

func startPattern(t *testing.T, config media.Config) (media.Source, *recorder) {
	t.Helper()
	recorded := &recorder{}
	started := NewPatternSource()
	if err := started.Start(t.Context(), config, recorded.deliver); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { mustClose(t, started) })
	return started, recorded
}

func mustClose(t *testing.T, source media.Source) {
	t.Helper()
	if err := source.Close(); err != nil {
		t.Error(err)
	}
}

func unitsOfType(frame media.Frame, kind byte) [][]byte {
	var matching [][]byte
	for _, unit := range decoder.SplitUnits(frame.Data) {
		if unit[0]&0x1f == kind {
			matching = append(matching, unit)
		}
	}
	return matching
}

func assertKeyframe(t *testing.T, frame media.Frame) sequenceParameters {
	t.Helper()
	if !frame.Keyframe {
		t.Fatal("frame is not marked as a keyframe")
	}
	units := decoder.SplitUnits(frame.Data)
	if units[0][0]&0x1f != unitTypeSequence || units[1][0]&0x1f != unitTypePicture {
		t.Fatal("keyframe does not begin with parameter sets")
	}
	if len(unitsOfType(frame, unitTypeIDR)) == 0 {
		t.Fatal("keyframe has no IDR slice")
	}
	return parseSequenceParameters(t, units[0])
}

func keyframes(frames []media.Frame) int {
	total := 0
	for _, frame := range frames {
		if frame.Keyframe {
			total++
		}
	}
	return total
}

func averageBytes(frames []media.Frame) int {
	total := 0
	for _, frame := range frames {
		total += len(frame.Data)
	}
	return total / max(1, len(frames))
}
