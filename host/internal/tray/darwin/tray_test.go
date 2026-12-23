//go:build darwin

package darwin

import (
	"context"
	"runtime/cgo"
	"slices"
	"testing"

	"github.com/coinbaselarper/opendesk/host/internal/tray"
)

type recordingSurface struct{ rendered chan []string }

func (recordingSurface) show() {}

func (s recordingSurface) render(items []item, _ icon) { s.rendered <- titles(items) }

func (recordingSurface) release() {}

func newHiddenTray() (*Tray, chan []string) {
	rendered := make(chan []string, 16)
	return newTray(func(cgo.Handle) surface { return recordingSurface{rendered} }), rendered
}

func TestRunRendersUpdatesUntilCancelled(t *testing.T) {
	for range 2 {
		target, rendered := newHiddenTray()
		target.Update(tray.State{Status: tray.StatusOffline})
		ctx, cancel := context.WithCancel(t.Context())
		returned := make(chan error, 1)
		mainThreadWork <- func() { returned <- target.Run(ctx, tray.Actions{}) }

		if first := receive(t, rendered); !slices.Contains(first, "OpenDesk: Offline") {
			t.Errorf("first render %q", first)
		}
		target.Update(tray.State{Status: tray.StatusReady})
		if second := receive(t, rendered); !slices.Contains(second, "OpenDesk: Ready") {
			t.Errorf("second render %q", second)
		}
		target.Update(tray.State{Status: tray.StatusConnected})
		if third := receive(t, rendered); !slices.Contains(third, "OpenDesk: Connected") {
			t.Errorf("third render %q", third)
		}

		cancel()
		if err := receive(t, returned); err != nil {
			t.Error(err)
		}
		target.Update(tray.State{})
	}
}

func TestRunReturnsWhenAlreadyCancelled(t *testing.T) {
	target, _ := newHiddenTray()
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	returned := make(chan error, 1)
	mainThreadWork <- func() { returned <- target.Run(ctx, tray.Actions{}) }
	if err := receive(t, returned); err != nil {
		t.Error(err)
	}
}

func TestRunRefusesToStartOffTheMainThread(t *testing.T) {
	target, rendered := newHiddenTray()
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	if err := target.Run(ctx, tray.Actions{}); err == nil {
		t.Error("ran away from the main thread")
	}
	if len(rendered) != 0 {
		t.Error("built a menu away from the main thread")
	}
}
