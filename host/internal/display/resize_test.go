package display

import (
	"testing"
	"time"
)

func enterWith(t *testing.T, keeper *Keeper, viewport Size) *Visitor {
	t.Helper()
	visitor := keeper.NewVisitor(true)
	visitor.Fit(viewport)
	visitor.Enter()
	visitor.Ready(t.Context())
	return visitor
}

func TestTurningAPhoneResizesTheMonitor(t *testing.T) {
	withKeeper(t, true, func(t *testing.T, keeper *Keeper, mac *fakeMac) {
		visitor := enterWith(t, keeper, portrait)
		time.Sleep(time.Minute)
		visitor.Fit(landscape)
		time.Sleep(settlePeriod + rearrangeTime)
		mac.expect(t, "create 800x1732", "resize 1732x800")
	})
}

func TestSizesThatFitTheSameChangeNothing(t *testing.T) {
	withKeeper(t, true, func(t *testing.T, keeper *Keeper, mac *fakeMac) {
		visitor := enterWith(t, keeper, Size{Width: 100, Height: 100})
		for side := range 700 {
			visitor.Fit(Size{Width: side + 1, Height: side + 1})
			time.Sleep(10 * time.Millisecond)
		}
		mac.expect(t, "create 800x800")
	})
}

func TestDraggingAWindowResizesOnceAtTheEnd(t *testing.T) {
	withKeeper(t, true, func(t *testing.T, keeper *Keeper, mac *fakeMac) {
		visitor := enterWith(t, keeper, square)
		for step := range 100 {
			visitor.Fit(Size{Width: 1000 + 2*step, Height: 1000})
			time.Sleep(50 * time.Millisecond)
		}
		time.Sleep(time.Second)
		mac.expect(t, "create 1000x1000", "resize 1198x1000")
	})
}

func TestGoingBackToTheShownSizeChangesNothing(t *testing.T) {
	withKeeper(t, true, func(t *testing.T, keeper *Keeper, mac *fakeMac) {
		visitor := enterWith(t, keeper, portrait)
		visitor.Fit(landscape)
		visitor.Fit(portrait)
		time.Sleep(time.Minute)
		mac.expect(t, "create 800x1732")
	})
}

func TestARestlessViewerCannotKeepRearrangingTheDisplays(t *testing.T) {
	withKeeper(t, true, func(t *testing.T, keeper *Keeper, mac *fakeMac) {
		visitor := enterWith(t, keeper, square)
		const minute = 60 * time.Second
		for step := range int(minute / settlePeriod) {
			visitor.Fit([]Size{portrait, landscape}[step%2])
			time.Sleep(settlePeriod)
		}
		visitor.Fit(square)
		time.Sleep(2 * resizeInterval)
		mac.lock.Lock()
		defer mac.lock.Unlock()
		if limit := int(minute/resizeInterval) + 2; mac.rearranged > limit {
			t.Errorf("rearranged the displays %d times in a minute", mac.rearranged)
		}
		if last := mac.events[len(mac.events)-1]; last != "resize 1000x1000" {
			t.Errorf("ended with %q", last)
		}
	})
}

func TestAReturningViewerWithAnotherShapeStartsOnce(t *testing.T) {
	withKeeper(t, true, func(t *testing.T, keeper *Keeper, mac *fakeMac) {
		enterWith(t, keeper, portrait).Leave()
		time.Sleep(lingerPeriod / 2)
		visitor := keeper.NewVisitor(true)
		visitor.Enter()
		time.AfterFunc(50*time.Millisecond, func() { visitor.Fit(landscape) })
		if waited := readyAfter(t, visitor); waited != 50*time.Millisecond+rearrangeTime {
			t.Errorf("waited %v", waited)
		}
		mac.expect(t, "create 800x1732", "resize 1732x800")
	})
}

func TestAMonitorThatCannotBeResizedIsReplaced(t *testing.T) {
	withKeeper(t, true, func(t *testing.T, keeper *Keeper, mac *fakeMac) {
		visitor := enterWith(t, keeper, portrait)
		mac.change(func() { mac.resizeErr = errRefused })
		visitor.Fit(landscape)
		time.Sleep(time.Minute)
		mac.expect(t, "create 800x1732", "stuck", "remove", "create 1732x800")
		mac.expectProblems(t)
	})
}
