//go:build darwin

package darwin

import (
	"context"
	"errors"
	"testing"
	"testing/synctest"
	"time"

	"github.com/coinbaselarper/opendesk/host/internal/cursor"
)

const settle = 200 * time.Millisecond

func withWatch(t *testing.T, mac *fakeMac, check func(*testing.T, *watch)) {
	t.Helper()
	synctest.Test(t, func(t *testing.T) {
		w := startWatch(t, mac)
		check(t, w)
		w.stop()
	})
}

func TestTheFirstStateArrivesAtOnceAndOnlyChangesFollow(t *testing.T) {
	mac := newFakeMac()
	withWatch(t, mac, func(t *testing.T, w *watch) {
		first := w.only()
		if first.X != 0.25 || first.Y != 0.5 || first.DisplayWidth != 1000 || first.Shape == nil {
			t.Fatalf("first state %+v", first)
		}
		if shape := first.Shape; shape.Width != 8 || shape.Height != 8 || shape.HotspotX != 1 || shape.HotspotY != 2 {
			t.Errorf("shape %+v", shape)
		}
		w.pass(time.Second)
		if repeated := w.take(); len(repeated) != 0 {
			t.Errorf("an unchanged cursor was delivered again: %+v", repeated)
		}
		mac.at = point{500, 250}
		w.pass(settle)
		if moved := w.only(); moved.X != 0.5 || moved.Shape != first.Shape {
			t.Errorf("after moving: %+v, first %+v", moved, first)
		}
	})
}

func TestAResizedDisplayReportsItsNewWidth(t *testing.T) {
	mac := newFakeMac()
	withWatch(t, mac, func(t *testing.T, w *watch) {
		shape := w.only().Shape
		mac.screen.width = 2000
		w.pass(settle)
		if resized := w.only(); resized.DisplayWidth != 2000 || resized.X != 0.125 || resized.Shape != shape {
			t.Errorf("after resizing: %+v", resized)
		}
	})
}

func TestANewLookGetsANewShapeAndAFamiliarOneItsOldShape(t *testing.T) {
	mac := newFakeMac()
	withWatch(t, mac, func(t *testing.T, w *watch) {
		arrow := w.only().Shape
		mac.lookNumber = 2
		w.pass(settle)
		beam := w.only().Shape
		if beam == nil || beam == arrow {
			t.Fatal("a different look kept the same shape")
		}
		mac.lookNumber = 1
		w.pass(settle)
		if again := w.only().Shape; again != arrow {
			t.Error("a familiar look was encoded again")
		}
	})
}

func TestAHiddenCursorHasNoShape(t *testing.T) {
	mac := newFakeMac()
	withWatch(t, mac, func(t *testing.T, w *watch) {
		shape := w.only().Shape
		mac.hidden = true
		w.pass(settle)
		if hidden := w.only(); hidden.Shape != nil || hidden.X != 0.25 {
			t.Errorf("hidden state %+v", hidden)
		}
		mac.hidden = false
		w.pass(settle)
		if shown := w.only(); shown.Shape != shape {
			t.Error("showing the cursor again changed its shape")
		}
	})
}

func TestACursorOnAnotherDisplayHasNoShape(t *testing.T) {
	mac := newFakeMac()
	withWatch(t, mac, func(t *testing.T, w *watch) {
		w.take()
		for _, step := range []struct {
			at      point
			x, y    float64
			visible bool
		}{
			{point{1000, 250}, 1, 0.5, false},
			{point{999, 250}, 0.999, 0.5, true},
			{point{-300, 250}, 0, 0.5, false},
			{point{0, 0}, 0, 0, true},
			{point{500, 700}, 0.5, 1, false},
		} {
			mac.at = step.at
			w.pass(settle)
			if got := w.only(); (got.Shape != nil) != step.visible || got.X != step.x || got.Y != step.y {
				t.Errorf("at %+v: %+v", step.at, got)
			}
		}
	})
}

func TestPositionsFollowAChangedDisplay(t *testing.T) {
	mac := newFakeMac()
	withWatch(t, mac, func(t *testing.T, w *watch) {
		w.take()
		mac.screen = display{origin: point{-250, 0}, width: 2000, height: 1000}
		w.pass(settle)
		if got := w.only(); got.X != 0.25 || got.Y != 0.25 {
			t.Errorf("state %+v", got)
		}
	})
}

func TestAnOddMissingReadIsIgnored(t *testing.T) {
	mac := newFakeMac()
	mac.missing = failuresUntilStopped - 1
	withWatch(t, mac, func(t *testing.T, w *watch) {
		if early := w.take(); len(early) != 0 {
			t.Fatalf("delivered %+v without a cursor", early)
		}
		w.pass(settle)
		if w.only().Shape == nil {
			t.Error("the cursor did not come back")
		}
		mac.missing = failuresUntilStopped - 1
		w.pass(time.Second)
		if len(w.take()) != 0 || mac.missing != 0 {
			t.Errorf("a short gap was reported, %d reads left", mac.missing)
		}
	})
}

func TestALastingAbsenceEndsTheWatch(t *testing.T) {
	for name, healthyFirst := range map[string]bool{"at the start": false, "later": true} {
		t.Run(name, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				mac := newFakeMac()
				if !healthyFirst {
					mac.missing = 1 << 30
				}
				w := startWatch(t, mac)
				if delivered := len(w.take()) == 1; delivered != healthyFirst {
					t.Fatalf("first state delivered: %v", delivered)
				}
				mac.missing = 1 << 30
				mac.publish()
				select {
				case err := <-w.done:
					if !errors.Is(err, cursor.ErrUnavailable) || !errors.Is(err, errNoCursor) {
						t.Errorf("error %v", err)
					}
				case <-time.After(time.Second):
					t.Error("watch kept running without a cursor")
				}
				w.cancel()
			})
		})
	}
}

func TestACancelledWatchReportsNothing(t *testing.T) {
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	watcher := &Watcher{system: newFakeMac().system()}
	if err := watcher.Watch(ctx, func(cursor.State) { t.Error("state after cancellation") }); err != nil {
		t.Error(err)
	}
}

func TestARestingCursorIsReadLessOften(t *testing.T) {
	mac := newFakeMac()
	withWatch(t, mac, func(t *testing.T, w *watch) {
		mac.lookReads = 0
		w.pass(time.Second)
		if mac.lookReads < 5 || mac.lookReads > 15 {
			t.Errorf("read a resting cursor's image %d times a second", mac.lookReads)
		}
		w.take()
		for range 60 {
			mac.at.x++
			w.pass(readInterval)
		}
		if moves := len(w.take()); moves < 58 || moves > 61 {
			t.Errorf("delivered %d positions in a second of movement", moves)
		}
	})
}
