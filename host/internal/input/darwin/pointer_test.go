//go:build darwin

package darwin

import (
	"errors"
	"math"
	"testing"
	"time"

	"github.com/lucideproxy/opendesk/host/internal/input"
)

func TestMoveToCoversTheSharedDisplay(t *testing.T) {
	for _, test := range []struct {
		name   string
		screen display
		x, y   float64
		want   point
	}{
		{"top left", display{point{0, 0}, 1800, 1169, 2}, 0, 0, point{0, 0}},
		{"middle", display{point{0, 0}, 1800, 1169, 2}, 0.5, 0.5, point{900, 584.5}},
		{"last retina pixel", display{point{0, 0}, 1800, 1169, 2}, 1, 1, point{1799.5, 1168.5}},
		{"last plain pixel", display{point{0, 0}, 1920, 1080, 1}, 1, 1, point{1919, 1079}},
		{"offset display", display{point{-1440, 100}, 1440, 900, 1}, 0.25, 0, point{-1080, 100}},
		{"out of range", display{point{0, 0}, 1920, 1080, 1}, -3, 7, point{0, 1079}},
	} {
		t.Run(test.name, func(t *testing.T) {
			injector, mac := newTestInjector(t)
			mac.screen = test.screen
			must(t, injector.MoveTo(test.x, test.y))
			got := only(t, mac)
			if got.kind != mouseMoved || got.at != test.want {
				t.Errorf("kind %d at %v, want %v", got.kind, got.at, test.want)
			}
		})
	}
}

func TestMoveToRejectsNaN(t *testing.T) {
	injector, mac := newTestInjector(t)
	if injector.MoveTo(math.NaN(), 0) == nil {
		t.Error("accepted NaN")
	}
	if len(mac.take()) != 0 {
		t.Error("posted an event")
	}
}

func TestMoveByStartsAtTheCursorAndAccumulates(t *testing.T) {
	injector, mac := newTestInjector(t)
	must(t, injector.MoveBy(10, -20))
	if got := only(t, mac); got.at != (point{110, 180}) || got.deltaX != 10 || got.deltaY != -20 {
		t.Errorf("first move %+v", got)
	}
	mac.now = mac.now.Add(time.Millisecond)
	must(t, injector.MoveBy(5, 5))
	if got := only(t, mac); got.at != (point{115, 185}) {
		t.Errorf("move before the cursor caught up landed at %v", got.at)
	}
	mac.now = mac.now.Add(time.Second)
	mac.cursor = point{500, 500}
	must(t, injector.MoveBy(1, 1))
	if got := only(t, mac); got.at != (point{501, 501}) {
		t.Errorf("move after someone else used the mouse landed at %v", got.at)
	}
}

func TestAPointerOnAnotherDisplayStartsInTheMiddle(t *testing.T) {
	for name, act := range map[string]func(*Injector) error{
		"moving":    func(i *Injector) error { return i.MoveBy(0, 0) },
		"pressing":  func(i *Injector) error { return i.Button(input.ButtonLeft, true) },
		"scrolling": func(i *Injector) error { return i.Wheel(0, 10) },
	} {
		injector, mac := newTestInjector(t)
		mac.screen = display{point{-800, 0}, 800, 1732, 2}
		must(t, act(injector))
		if got := only(t, mac); got.at != (point{-400, 866}) {
			t.Errorf("%s began at %v", name, got.at)
		}
	}
}

func TestMoveByStopsAtTheEdgeButReportsTheFullDelta(t *testing.T) {
	injector, mac := newTestInjector(t)
	must(t, injector.MoveBy(-5000, 0))
	if got := only(t, mac); got.at.x != 0 || got.deltaX != -5000 {
		t.Errorf("got %+v", got)
	}
}

func TestMovingWithAButtonHeldDrags(t *testing.T) {
	for button, want := range map[input.Button]struct {
		down, dragged, up mouseKind
		number            int
	}{
		input.ButtonLeft:    {leftDown, leftDragged, leftUp, 0},
		input.ButtonRight:   {rightDown, rightDragged, rightUp, 1},
		input.ButtonMiddle:  {otherDown, otherDragged, otherUp, 2},
		input.ButtonBack:    {otherDown, otherDragged, otherUp, 3},
		input.ButtonForward: {otherDown, otherDragged, otherUp, 4},
	} {
		injector, mac := newTestInjector(t)
		must(t, injector.Button(button, true))
		must(t, injector.MoveTo(0.5, 0.5))
		must(t, injector.Button(button, false))
		must(t, injector.MoveTo(0.25, 0.25))
		posted := mac.take()
		if len(posted) != 4 {
			t.Fatalf("button %d posted %d events", button, len(posted))
		}
		for index, kind := range []mouseKind{want.down, want.dragged, want.up, mouseMoved} {
			if posted[index].kind != kind {
				t.Errorf("button %d event %d has kind %d, want %d", button, index, posted[index].kind, kind)
			}
		}
		for _, event := range posted[:3] {
			if event.button != want.number {
				t.Errorf("button %d built number %d, want %d", button, event.button, want.number)
			}
		}
		if posted[2].at != (point{900, 584.5}) {
			t.Errorf("button %d released at %v", button, posted[2].at)
		}
	}
}

func clickAt(t *testing.T, injector *Injector, mac *fakeMac, button input.Button) int {
	t.Helper()
	must(t, injector.Button(button, true))
	must(t, injector.Button(button, false))
	posted := mac.take()
	if len(posted) != 2 || posted[0].clickCount != posted[1].clickCount {
		t.Fatalf("click posted %+v", posted)
	}
	return posted[0].clickCount
}

func TestClicksCountUpWhileFastAndClose(t *testing.T) {
	injector, mac := newTestInjector(t)
	for _, want := range []int{1, 2, 3} {
		if got := clickAt(t, injector, mac, input.ButtonLeft); got != want {
			t.Errorf("click count %d, want %d", got, want)
		}
		mac.now = mac.now.Add(400 * time.Millisecond)
	}
	mac.now = mac.now.Add(time.Second)
	if got := clickAt(t, injector, mac, input.ButtonLeft); got != 1 {
		t.Errorf("slow click counted %d", got)
	}
	if got := clickAt(t, injector, mac, input.ButtonRight); got != 1 {
		t.Errorf("another button counted %d", got)
	}
	mac.now = mac.now.Add(200 * time.Millisecond)
	mac.cursor = point{300, 300}
	if got := clickAt(t, injector, mac, input.ButtonRight); got != 1 {
		t.Errorf("distant click counted %d", got)
	}
}

func TestDuplicateButtonStatesAreIgnored(t *testing.T) {
	injector, mac := newTestInjector(t)
	must(t, injector.Button(input.ButtonLeft, false))
	if len(mac.take()) != 0 {
		t.Error("released a button that was not held")
	}
	must(t, injector.Button(input.ButtonLeft, true))
	must(t, injector.Button(input.ButtonLeft, true))
	only(t, mac)
	if err := injector.Button(input.Button(9), true); !errors.Is(err, errors.ErrUnsupported) {
		t.Errorf("error %v", err)
	}
}

func TestMouseEventsCarryHeldModifiers(t *testing.T) {
	injector, mac := newTestInjector(t)
	must(t, injector.Key("MetaLeft", true))
	mac.take()
	must(t, injector.Button(input.ButtonLeft, true))
	must(t, injector.MoveBy(1, 0))
	must(t, injector.Wheel(0, 10))
	for _, event := range mac.take() {
		if event.flags != command|leftCommand {
			t.Errorf("kind %d flags %#x", event.kind, event.flags)
		}
	}
}

func TestWheelFollowsDOMDirections(t *testing.T) {
	injector, mac := newTestInjector(t)
	must(t, injector.Wheel(30, 120))
	got := only(t, mac)
	if int(got.kind) != scrolled || got.scrollY != -120 || got.scrollX != -30 || got.at != mac.cursor {
		t.Errorf("scrolling down and right built %+v", got)
	}
	must(t, injector.Wheel(-30, -120))
	if got := only(t, mac); got.scrollY != 120 || got.scrollX != 30 {
		t.Errorf("scrolling up and left built %+v", got)
	}
}

func TestWheelKeepsFractionsOfAPixel(t *testing.T) {
	injector, mac := newTestInjector(t)
	total := 0
	for range 10 {
		must(t, injector.Wheel(0, 0.25))
		for _, event := range mac.take() {
			total += event.scrollY
		}
	}
	if total != -2 {
		t.Errorf("ten quarter pixels scrolled %d, want -2", total)
	}
}

func TestWheelRejectsNonFiniteDeltas(t *testing.T) {
	injector, mac := newTestInjector(t)
	if injector.Wheel(math.Inf(1), 0) == nil || injector.Wheel(0, math.NaN()) == nil {
		t.Error("accepted a non-finite delta")
	}
	if len(mac.take()) != 0 {
		t.Error("posted an event")
	}
}
