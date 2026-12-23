//go:build darwin

package darwin

import (
	"errors"
	"testing"
	"testing/synctest"
	"time"

	"github.com/lucideproxy/opendesk/host/internal/display"
)

const (
	mainID    = 1
	virtualID = 7
)

type fakeScreens struct {
	areas map[uint32]area
	modes map[uint32]mode
}

func (f *fakeScreens) shared() *Shared {
	return &Shared{screens: screens{
		main:   func() uint32 { return mainID },
		bounds: func(id uint32) area { return f.areas[id] },
		mode:   func(id uint32) mode { return f.modes[id] },
	}}
}

func current(t *testing.T, shared *Shared) Display {
	t.Helper()
	shown, err := shared.Current()
	if err != nil {
		t.Fatal(err)
	}
	return shown
}

func TestTheVirtualMonitorIsSharedWhileItExists(t *testing.T) {
	laptop := area{width: 1512, height: 982}
	fake := &fakeScreens{areas: map[uint32]area{mainID: laptop}, modes: map[uint32]mode{mainID: {points: 1512, pixels: 3024}}}
	shared := fake.shared()
	main := Display{ID: mainID, Width: 1512, Height: 982, Scale: 2}
	if got := current(t, shared); got != main {
		t.Fatalf("shares %+v", got)
	}

	fake.areas[virtualID] = area{x: 1512, width: 800, height: 1732}
	shared.use(virtualID, display.Size{Width: 800, Height: 1732})
	virtual := current(t, shared)
	if want := (Display{
		ID: virtualID, X: 1512, Width: 800, Height: 1732, Scale: 2, IsVirtual: true, Revision: 1,
	}); virtual != want {
		t.Fatalf("shares %+v", virtual)
	}
	if width, height := virtual.Pixels(); width != 1600 || height != 3464 {
		t.Errorf("has %dx%d pixels", width, height)
	}

	delete(fake.areas, virtualID)
	if got := current(t, shared); got.ID != mainID || got.IsVirtual {
		t.Errorf("shares %+v after the monitor vanished", got)
	}
	shared.use(0, display.Size{})
	main.Revision = 2
	if got := current(t, shared); got != main {
		t.Errorf("shares %+v after the monitor was removed", got)
	}
}

func TestTheScaleOfTheVirtualMonitorIsWorkedOut(t *testing.T) {
	size := display.Size{Width: 1440, Height: 900}
	for name, test := range map[string]struct {
		width float64
		mode  mode
		want  float64
	}{
		"mode is unreadable":       {1440, mode{}, 2},
		"mode is readable":         {1440, mode{points: 1440, pixels: 1440}, 1},
		"mode is out of date":      {1440, mode{points: 800, pixels: 800}, 2},
		"shown without scaling":    {2880, mode{}, 1},
		"another resolution":       {1280, mode{points: 1280, pixels: 2560}, 2},
		"unreadable pixel density": {1440, mode{points: 1440}, 2},
	} {
		if got := test.mode.virtualScale(area{width: test.width, height: 900}, size); got != test.want {
			t.Errorf("%s: scale %v, want %v", name, got, test.want)
		}
	}
}

func TestAMacWithoutDisplaysSharesNothing(t *testing.T) {
	if shown, err := (&fakeScreens{}).shared().Current(); !errors.Is(err, errNoDisplay) {
		t.Errorf("shares %+v, %v", shown, err)
	}
}

func TestAChangeThatNeverEndsIsNotWaitedFor(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		shared := (&fakeScreens{}).shared()
		if shared.IsChanging() {
			t.Error("changes from the start")
		}
		finished := shared.rearrange()
		if !shared.IsChanging() {
			t.Error("the change goes unnoticed")
		}
		time.Sleep(rearrangeLimit)
		if shared.IsChanging() {
			t.Error("a stuck change blocks everyone")
		}
		finished()
		shared.rearrange()()
		if shared.IsChanging() {
			t.Error("the change never ends")
		}
	})
}
