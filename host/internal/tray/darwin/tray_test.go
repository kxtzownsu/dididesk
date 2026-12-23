//go:build darwin

package darwin

import (
	"context"
	"errors"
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
	target, rendered, _ := newHiddenTrayWith(&recordingWindows{})
	return target, rendered
}

func newHiddenTrayWith(shown *recordingWindows) (*Tray, chan []string, *recordingWindows) {
	rendered := make(chan []string, 16)
	target := newTray(
		func(cgo.Handle) surface { return recordingSurface{rendered} },
		func(cgo.Handle) windows { return shown },
	)
	return target, rendered, shown
}

func TestASlowServerCheckLeavesTheMenuResponsive(t *testing.T) {
	calls := make(chan string, 32)
	target, rendered, shown := newHiddenTrayWith(&recordingWindows{live: calls})
	shown.onAsk = func() { target.submitServer("  desk.example.com \n") }
	target.Update(tray.State{NeedsServer: true})

	asked, answer := make(chan string, 1), make(chan error)
	actions := tray.Actions{SetServer: func(address string) error {
		asked <- address
		return <-answer
	}}
	ctx, cancel := context.WithCancel(t.Context())
	returned := make(chan error, 1)
	mainThreadWork <- func() { returned <- target.Run(ctx, actions) }

	if address := receive(t, asked); address != "desk.example.com" {
		t.Errorf("asked for %q", address)
	}
	receive(t, rendered)
	target.Update(tray.State{Status: tray.StatusOffline, NeedsServer: true})
	if menu := receive(t, rendered); !slices.Contains(menu, "OpenDesk: Offline") {
		t.Errorf("menu %q", menu)
	}

	answer <- errors.New("that isn't an address")
	receive(t, rendered)
	cancel()
	if err := receive(t, returned); err != nil {
		t.Error(err)
	}
	want := []string{"ask server ", "pending", "failed That isn't an address.", "release"}
	var got []string
	for len(calls) > 0 {
		got = append(got, <-calls)
	}
	if !slices.Equal(got, want) {
		t.Errorf("window calls %q, want %q", got, want)
	}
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
