//go:build darwin

package darwin

import (
	"context"
	"errors"
	"slices"
	"sync"
	"testing"
	"testing/synctest"
	"time"

	"github.com/coinbaselarper/opendesk/host/internal/media"
)

var errTemporary = errors.New("temporary trouble")

type fakeMac struct {
	mutex      sync.Mutex
	events     []string
	denied     bool
	sleeping   bool
	stuck      bool
	display    media.Size
	startFails func() error
	capture    *fakeCapture
	mailbox    mailbox
	config     media.Config
}

type fakeCapture struct {
	mac    *fakeMac
	shown  media.Size
	pixels media.Size
	ended  chan error
}

func (f *fakeMac) log(event string) { f.events = append(f.events, event) }

func (f *fakeMac) change(update func()) {
	f.mutex.Lock()
	defer f.mutex.Unlock()
	update()
}

func (f *fakeMac) history() []string {
	f.mutex.Lock()
	defer f.mutex.Unlock()
	return slices.Clone(f.events)
}

func (f *fakeMac) count(event string) int {
	total := 0
	for _, seen := range f.history() {
		if seen == event {
			total++
		}
	}
	return total
}

func (f *fakeMac) permitted() bool {
	f.mutex.Lock()
	defer f.mutex.Unlock()
	return !f.denied
}

func (f *fakeMac) declareActivity() error {
	f.change(func() {
		f.log("wake")
		if !f.stuck {
			time.AfterFunc(time.Second, func() { f.change(func() { f.sleeping = false }) })
		}
	})
	return nil
}

func (f *fakeMac) asleep() bool {
	f.mutex.Lock()
	defer f.mutex.Unlock()
	return f.sleeping
}

func (f *fakeMac) keepAwake() (func(), error) {
	f.change(func() { f.log("hold") })
	return func() { f.change(func() { f.log("release") }) }, nil
}

func (f *fakeMac) start(waiting mailbox, config media.Config) (displayCapture, error) {
	f.mutex.Lock()
	defer f.mutex.Unlock()
	if f.sleeping {
		return nil, errors.New("captured a sleeping display")
	}
	if f.startFails != nil {
		if err := f.startFails(); err != nil {
			f.log("start failed")
			return nil, err
		}
	}
	f.log("start")
	f.config = config
	f.mailbox = waiting
	f.capture = &fakeCapture{mac: f, shown: f.display, pixels: fit(f.display, config.MaxSize), ended: make(chan error, 1)}
	return f.capture, nil
}

func (f *fakeMac) show(t *testing.T) {
	t.Helper()
	f.mutex.Lock()
	defer f.mutex.Unlock()
	pool, err := newSurfacePool(f.capture.pixels)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.release()
	shown, err := pool.take()
	if err != nil {
		t.Fatal(err)
	}
	f.mailbox.put(picture{surface: shown, capturedAt: time.Now()})
}

func (f *fakeMac) endCapture(err error) {
	f.mutex.Lock()
	defer f.mutex.Unlock()
	f.capture.ended <- err
}

func (c *fakeCapture) size() media.Size { return c.pixels }

func (c *fakeCapture) stopped() <-chan error { return c.ended }

func (c *fakeCapture) displayChanged() bool {
	c.mac.mutex.Lock()
	defer c.mac.mutex.Unlock()
	return c.mac.display != c.shown
}

func (c *fakeCapture) setFrameRate(int) error { return nil }

func (c *fakeCapture) stop() { c.mac.change(func() { c.mac.log("stop") }) }

type fakeEncoder struct{}

func (fakeEncoder) encode(_ *surface, forced bool) (accessUnit, error) {
	return accessUnit{data: []byte{1}, keyframe: forced}, nil
}

func (fakeEncoder) setRate(int, int) error { return nil }

func (fakeEncoder) close() {}

func workingEncoder(encoderSettings) (videoEncoder, error) { return fakeEncoder{}, nil }

func newFakeMac() *fakeMac { return &fakeMac{display: media.Size{Width: 3024, Height: 1964}} }

func (f *fakeMac) source() *source {
	return newScreenSource(captureSystem{permitted: f.permitted, power: f, start: f.start}, workingEncoder)
}

func startScreen(t *testing.T, ctx context.Context, mac *fakeMac) (*source, *recorder) {
	t.Helper()
	recorded := &recorder{}
	started := mac.source()
	if err := started.Start(ctx, hd, recorded.deliver); err != nil {
		t.Fatal(err)
	}
	return started, recorded
}

func assertHistory(t *testing.T, mac *fakeMac, want ...string) {
	t.Helper()
	if got := mac.history(); !slices.Equal(got, want) {
		t.Fatalf("history is %q, want %q", got, want)
	}
}

func assertNoFailure(t *testing.T, source media.Source) {
	t.Helper()
	select {
	case err := <-source.Failed():
		t.Fatalf("unexpected failure: %v", err)
	default:
	}
}

func assertFailure(t *testing.T, source media.Source, want error) {
	t.Helper()
	select {
	case err := <-source.Failed():
		if !errors.Is(err, want) {
			t.Fatalf("failed with %v, want %v", err, want)
		}
	default:
		t.Fatal("no failure was reported")
	}
	assertNoFailure(t, source)
}

func TestMissingPermissionNeverTouchesTheDisplay(t *testing.T) {
	mac := newFakeMac()
	mac.denied = true
	err := mac.source().Start(t.Context(), hd, func(media.Frame) { t.Error("frame without permission") })
	if !errors.Is(err, media.ErrPermission) {
		t.Fatalf("got %v, want ErrPermission", err)
	}
	assertHistory(t, mac)
}

func TestScreenWakesTheDisplayBeforeCapturing(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		mac := newFakeMac()
		mac.sleeping = true
		source, _ := startScreen(t, t.Context(), mac)
		assertHistory(t, mac, "wake", "hold", "start")
		mustClose(t, source)
		assertHistory(t, mac, "wake", "hold", "start", "stop", "release")
		assertNoFailure(t, source)
	})
}

func TestDisplayThatStaysAsleepFailsAfterABoundedWait(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		mac := newFakeMac()
		mac.sleeping, mac.stuck = true, true
		began := time.Now()
		err := mac.source().Start(t.Context(), hd, func(media.Frame) {})
		if !errors.Is(err, media.ErrUnavailable) {
			t.Fatalf("got %v, want ErrUnavailable", err)
		}
		if waited := time.Since(began); waited != displayWakeTimeout {
			t.Fatalf("waited %v", waited)
		}
		assertHistory(t, mac, "wake")
	})
}

func TestStartWaitsForTheDisplayToBeListed(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		mac := newFakeMac()
		attempts := 0
		mac.startFails = func() error {
			if attempts++; attempts < 3 {
				return errNoDisplay
			}
			return nil
		}
		source, _ := startScreen(t, t.Context(), mac)
		defer mustClose(t, source)
		if mac.count("hold") != 1 || mac.count("start") != 1 {
			t.Fatalf("history is %q", mac.history())
		}
	})
}

func TestFailedStartReleasesTheDisplay(t *testing.T) {
	mac := newFakeMac()
	mac.startFails = func() error { return errTemporary }
	if err := mac.source().Start(t.Context(), hd, func(media.Frame) {}); !errors.Is(err, errTemporary) {
		t.Fatalf("got %v", err)
	}
	assertHistory(t, mac, "wake", "hold", "start failed", "release")
}

func TestCancellationReleasesTheDisplaySilently(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		mac := newFakeMac()
		ctx, cancel := context.WithCancel(t.Context())
		source, _ := startScreen(t, ctx, mac)
		cancel()
		synctest.Wait()
		assertHistory(t, mac, "wake", "hold", "start", "stop", "release")
		assertNoFailure(t, source)
		mustClose(t, source)
	})
}

func TestScreenRecoversWhenTheDisplaySleeps(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		mac := newFakeMac()
		source, recorded := startScreen(t, t.Context(), mac)
		defer mustClose(t, source)
		mac.change(func() { mac.sleeping = true })
		time.Sleep(3 * time.Second)
		assertHistory(t, mac, "wake", "hold", "start", "stop", "wake", "start")
		mac.show(t)
		synctest.Wait()
		if recorded.count() != 1 {
			t.Fatal("no picture after the display woke up")
		}
		assertNoFailure(t, source)
	})
}

func TestScreenFollowsAResolutionChange(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		mac := newFakeMac()
		source, recorded := startScreen(t, t.Context(), mac)
		defer mustClose(t, source)
		mac.show(t)
		synctest.Wait()
		mac.change(func() { mac.display = media.Size{Width: 1920, Height: 1080} })
		time.Sleep(time.Second)
		mac.show(t)
		synctest.Wait()
		frames := recorded.since(0)
		if len(frames) != 2 {
			t.Fatalf("got %d frames", len(frames))
		}
		if want := (media.Size{Width: 1108, Height: 720}); frames[0].Size != want {
			t.Fatalf("first frame is %v, want %v", frames[0].Size, want)
		}
		if want := (media.Size{Width: 1280, Height: 720}); frames[1].Size != want || !frames[1].Keyframe {
			t.Fatalf("frame after the change is %v, keyframe %v", frames[1].Size, frames[1].Keyframe)
		}
		assertNoFailure(t, source)
	})
}

func TestRevokedPermissionFailsOnce(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		mac := newFakeMac()
		source, _ := startScreen(t, t.Context(), mac)
		mac.change(func() { mac.denied = true })
		mac.endCapture(errTemporary)
		time.Sleep(time.Second)
		assertFailure(t, source, media.ErrPermission)
		assertHistory(t, mac, "wake", "hold", "start", "stop", "release")
		mustClose(t, source)
		assertNoFailure(t, source)
	})
}

func TestStoppingFromTheMenuBarIsFinal(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		mac := newFakeMac()
		source, _ := startScreen(t, t.Context(), mac)
		defer mustClose(t, source)
		mac.endCapture(errStoppedByUser)
		time.Sleep(time.Second)
		assertFailure(t, source, errStoppedByUser)
		if mac.count("start") != 1 {
			t.Fatal("capture restarted against the user's wish")
		}
	})
}

func TestScreenRecoversFromAShortOutageButNotALongOne(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		mac := newFakeMac()
		source, _ := startScreen(t, t.Context(), mac)
		defer mustClose(t, source)
		mac.change(func() { mac.startFails = func() error { return errTemporary } })
		mac.endCapture(errTemporary)
		time.Sleep(recoveryWindow / 2)
		assertNoFailure(t, source)
		mac.change(func() { mac.startFails = nil })
		time.Sleep(time.Minute)
		assertNoFailure(t, source)
		mac.change(func() { mac.startFails = func() error { return errTemporary } })
		mac.endCapture(errTemporary)
		time.Sleep(recoveryWindow / 2)
		assertNoFailure(t, source)
		time.Sleep(recoveryWindow)
		assertFailure(t, source, errTemporary)
	})
}

func TestRestartedCaptureKeepsTheLatestSettings(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		mac := newFakeMac()
		source := mac.source()
		config := hd
		config.HideCursor = true
		if err := source.Start(t.Context(), config, func(media.Frame) {}); err != nil {
			t.Fatal(err)
		}
		source.SetFrameRate(24)
		synctest.Wait()
		mac.endCapture(errTemporary)
		time.Sleep(time.Second)
		mustClose(t, source)
		if mac.count("start") != 2 || !mac.config.HideCursor || mac.config.FPS != 24 {
			t.Fatalf("restarted %d times with %+v", mac.count("start")-1, mac.config)
		}
	})
}
