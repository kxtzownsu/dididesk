//go:build darwin

package darwin

import (
	"context"
	"errors"
	"sync/atomic"
	"testing"
	"testing/synctest"
	"time"

	"github.com/coinbaselarper/opendesk/host/internal/media"
)

type scriptedEncoder struct {
	forced  []bool
	respond func(call int) (accessUnit, error)
}

func (s *scriptedEncoder) encode(_ *surface, forced bool) (accessUnit, error) {
	s.forced = append(s.forced, forced)
	return s.respond(len(s.forced) - 1)
}

func (s *scriptedEncoder) setRate(int, int) error { return nil }

func (s *scriptedEncoder) close() {}

func startStillScreen(t *testing.T, factory encoderFactory) (*source, *recorder) {
	t.Helper()
	mac := newFakeMac()
	started := mac.source()
	started.newEncoder = factory
	recorded := &recorder{}
	if err := started.Start(t.Context(), hd, recorded.deliver); err != nil {
		t.Fatal(err)
	}
	mac.show(t)
	synctest.Wait()
	return started, recorded
}

func TestKeyframeRequestWorksOnAStillScreen(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		source, recorded := startStillScreen(t, workingEncoder)
		defer mustClose(t, source)
		time.Sleep(5 * time.Second)
		before := recorded.count()
		time.Sleep(5 * time.Second)
		if recorded.count() != before {
			t.Fatalf("a settled screen produced %d more frames", recorded.count()-before)
		}
		source.RequestKeyframe()
		time.Sleep(50 * time.Millisecond)
		frames := recorded.since(before)
		if len(frames) != 1 || !frames[0].Keyframe {
			t.Fatalf("a keyframe request produced %d frames", len(frames))
		}
	})
}

func TestKeyframeRequestIsNotPassedOverWhenPicturesWait(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		source := newSource(openPattern, workingEncoder)
		wanted, frames := false, 0
		err := source.Start(t.Context(), hd, func(frame media.Frame) {
			frames++
			if wanted && !frame.Keyframe {
				t.Errorf("frame %d ignored a waiting keyframe request", frames)
			}
			wanted = frames%2 == 0
			if wanted {
				source.RequestKeyframe()
			}
			time.Sleep(3 * frameInterval(hd.FPS))
		})
		if err != nil {
			t.Fatal(err)
		}
		time.Sleep(2 * time.Second)
		mustClose(t, source)
		if frames < 30 {
			t.Fatalf("only %d frames arrived", frames)
		}
	})
}

type slowEncoder struct {
	fakeEncoder
	seen []*surface
}

func (s *slowEncoder) encode(shown *surface, _ bool) (accessUnit, error) {
	s.seen = append(s.seen, shown)
	time.Sleep(3 * frameInterval(hd.FPS))
	return accessUnit{data: []byte{1}}, nil
}

func TestWaitingPictureIsPreferredOverRepeatingTheOldOne(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		encoder := &slowEncoder{}
		source := newSource(openPattern, func(encoderSettings) (videoEncoder, error) { return encoder, nil })
		if err := source.Start(t.Context(), hd, func(media.Frame) {}); err != nil {
			t.Fatal(err)
		}
		for range 30 {
			source.RequestKeyframe()
			time.Sleep(100 * time.Millisecond)
		}
		mustClose(t, source)
		for index := 1; index < len(encoder.seen); index++ {
			if encoder.seen[index] == encoder.seen[index-1] {
				t.Fatalf("picture %d was encoded again while a newer one waited", index)
			}
		}
	})
}

func TestPictureDroppedByTheEncoderIsSentAgain(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		encoder := &scriptedEncoder{respond: func(call int) (accessUnit, error) {
			if call < 3 {
				return accessUnit{}, nil
			}
			return accessUnit{data: []byte{1}, keyframe: true}, nil
		}}
		source, recorded := startStillScreen(t, func(encoderSettings) (videoEncoder, error) { return encoder, nil })
		time.Sleep(4 * 2 * frameInterval(hd.FPS))
		mustClose(t, source)
		if recorded.count() != 1 || len(encoder.forced) != 4 {
			t.Fatalf("delivered %d frames in %d tries", recorded.count(), len(encoder.forced))
		}
	})
}

func TestBrokenEncoderIsReplaced(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		created := 0
		source, recorded := startStillScreen(t, func(encoderSettings) (videoEncoder, error) {
			created++
			if created == 1 {
				return &scriptedEncoder{respond: func(int) (accessUnit, error) { return accessUnit{}, errTemporary }}, nil
			}
			return fakeEncoder{}, nil
		})
		time.Sleep(retryDelay + 50*time.Millisecond)
		mustClose(t, source)
		if frames := recorded.since(0); created != 2 || len(frames) != 1 || !frames[0].Keyframe {
			t.Fatalf("created %d encoders and delivered %d frames", created, len(frames))
		}
		assertNoFailure(t, source)
	})
}

func TestEncoderThatCannotBeRecreatedFailsTheSource(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		broken := false
		source, _ := startStillScreen(t, func(encoderSettings) (videoEncoder, error) {
			if broken {
				return nil, errTemporary
			}
			broken = true
			return &scriptedEncoder{respond: func(int) (accessUnit, error) { return accessUnit{}, errTemporary }}, nil
		})
		time.Sleep(recoveryWindow / 2)
		assertNoFailure(t, source)
		time.Sleep(recoveryWindow)
		assertFailure(t, source, errTemporary)
		mustClose(t, source)
	})
}

func TestStartReportsAnEncoderThatCannotBeCreated(t *testing.T) {
	mac := newFakeMac()
	source := mac.source()
	source.newEncoder = func(encoderSettings) (videoEncoder, error) { return nil, errTemporary }
	if err := source.Start(t.Context(), hd, func(media.Frame) {}); !errors.Is(err, errTemporary) {
		t.Fatalf("got %v", err)
	}
	assertHistory(t, mac, "wake", "hold", "start", "stop", "release")
	assertNoFailure(t, source)
}

func TestPatternIsSilentAfterCloseAndCancellation(t *testing.T) {
	for name, viaContext := range map[string]bool{"close": false, "cancel": true} {
		t.Run(name, func(t *testing.T) {
			ctx, cancel := context.WithCancel(t.Context())
			defer cancel()
			recorded := &recorder{}
			source := NewPatternSource()
			if err := source.Start(ctx, hd, recorded.deliver); err != nil {
				t.Fatal(err)
			}
			recorded.waitForCount(t, 5)
			if viaContext {
				cancel()
			}
			mustClose(t, source)
			assertNoFailure(t, source)
		})
	}
}

func TestSourceCanBeClosedAndStartedRepeatedly(t *testing.T) {
	source := NewPatternSource()
	mustClose(t, source)
	for range 10 {
		var closed atomic.Bool
		var late atomic.Int32
		recorded := &recorder{}
		err := source.Start(t.Context(), hd, func(frame media.Frame) {
			if closed.Load() {
				late.Add(1)
			}
			recorded.deliver(frame)
		})
		if err != nil {
			t.Fatal(err)
		}
		if err := source.Start(t.Context(), hd, recorded.deliver); !errors.Is(err, errAlreadyStarted) {
			t.Fatalf("second start returned %v", err)
		}
		recorded.waitForCount(t, 3)
		for range 2 {
			mustClose(t, source)
			closed.Store(true)
		}
		source.RequestKeyframe()
		source.SetBitrate(100)
		source.SetFrameRate(10)
		time.Sleep(40 * time.Millisecond)
		if late.Load() != 0 {
			t.Fatal("a frame arrived after Close")
		}
	}
}
