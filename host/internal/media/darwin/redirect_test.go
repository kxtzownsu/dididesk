//go:build darwin

package darwin

import (
	"testing"
	"testing/synctest"
	"time"

	"github.com/lucideproxy/opendesk/host/internal/media"
)

const rearrangeTime = 270 * time.Millisecond

func (f *fakeMac) replaceDisplay(size media.Size) {
	f.change(func() { f.changing, f.display = true, size })
	time.Sleep(rearrangeTime)
	f.change(func() {
		f.changing = false
		f.replaced++
	})
}

func TestReplacingTheDisplayNeverEndsTheSession(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		mac := newFakeMac()
		source, _ := startScreen(t, t.Context(), mac)
		defer mustClose(t, source)
		const changes = 200
		for step := range changes {
			mac.replaceDisplay(media.Size{Width: 1600 + 2*step, Height: 3464})
			time.Sleep(2 * displayCheckInterval)
		}
		assertNoFailure(t, source)
		if starts := mac.count("start"); starts != changes+1 {
			t.Fatalf("started %d times for %d changes", starts, changes)
		}
	})
}

func TestCaptureWaitsUntilTheDisplayIsReplaced(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		mac := newFakeMac()
		source, _ := startScreen(t, t.Context(), mac)
		defer mustClose(t, source)
		mac.change(func() { mac.changing, mac.restless = true, true })
		mac.endCapture(errTemporary)
		time.Sleep(time.Second)
		if mac.count("start") != 1 {
			t.Fatal("captured a display that was being rearranged")
		}
		mac.change(func() { mac.changing, mac.restless = false, false })
		time.Sleep(displayCheckInterval)
		synctest.Wait()
		if mac.count("start") != 2 {
			t.Fatal("capture did not continue")
		}
		assertNoFailure(t, source)
	})
}

func TestARemovedDisplayMovesTheCaptureInsteadOfEndingIt(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		mac := newFakeMac()
		source, _ := startScreen(t, t.Context(), mac)
		defer mustClose(t, source)
		mac.change(func() { mac.replaced++ })
		mac.endCapture(errStoppedByUser)
		time.Sleep(time.Second)
		assertNoFailure(t, source)
		assertHistory(t, mac, "wake", "hold", "start", "stop", "wake", "start")
	})
}

func TestAReplacedDisplayThatCannotBeCapturedIsGivenUpOn(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		mac := newFakeMac()
		source, _ := startScreen(t, t.Context(), mac)
		defer mustClose(t, source)
		mac.change(func() { mac.startFails = func() error { return errNoDisplay } })
		mac.replaceDisplay(retina)
		time.Sleep(recoveryWindow / 2)
		assertNoFailure(t, source)
		time.Sleep(recoveryWindow)
		assertFailure(t, source, errNoDisplay)
	})
}
