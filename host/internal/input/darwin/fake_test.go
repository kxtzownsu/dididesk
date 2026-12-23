//go:build darwin

package darwin

import (
	"testing"
	"time"
)

type fakeMac struct {
	trusted bool
	screen  display
	cursor  point
	now     time.Time
	posted  []snapshot
}

func newFakeMac() *fakeMac {
	return &fakeMac{
		trusted: true,
		screen:  display{origin: point{0, 0}, width: 1800, height: 1169, scale: 2},
		cursor:  point{100, 200},
		now:     time.Unix(1_000_000, 0),
	}
}

func (f *fakeMac) system() system {
	return system{
		trusted:             func() bool { return f.trusted },
		mainDisplay:         func() (display, error) { return f.screen, nil },
		cursor:              func() (point, error) { return f.cursor, nil },
		post:                func(event eventRef) { f.posted = append(f.posted, takeSnapshot(event)) },
		now:                 func() time.Time { return f.now },
		doubleClickInterval: 500 * time.Millisecond,
	}
}

func (f *fakeMac) take() []snapshot {
	posted := f.posted
	f.posted = nil
	return posted
}

func newTestInjector(t *testing.T) (*Injector, *fakeMac) {
	t.Helper()
	mac := newFakeMac()
	injector, err := newInjector(mac.system())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if err := injector.Close(); err != nil {
			t.Error(err)
		}
	})
	return injector, mac
}

func must(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}

func only(t *testing.T, mac *fakeMac) snapshot {
	t.Helper()
	posted := mac.take()
	if len(posted) != 1 {
		t.Fatalf("posted %d events, want 1: %+v", len(posted), posted)
	}
	return posted[0]
}
