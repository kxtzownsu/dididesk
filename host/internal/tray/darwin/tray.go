//go:build darwin

package darwin

/*
#include "menu.h"
*/
import "C"

import (
	"context"
	"errors"
	"runtime"
	"runtime/cgo"
	"strings"
	"sync"

	"github.com/coinbaselarper/opendesk/host/internal/tray"
)

func init() { runtime.LockOSThread() }

type surface interface {
	show()
	render(items []item, image icon)
	release()
}

type Tray struct {
	newSurface func(cgo.Handle) surface
	newWindows func(cgo.Handle) windows
	access     func() access
	handle     cgo.Handle

	mu      sync.Mutex
	state   tray.State
	running bool

	effects effects
	surface surface
	guide   *guide
	answers chan error
}

var _ tray.Tray = (*Tray)(nil)

func New() *Tray {
	return newTray(
		func(handle cgo.Handle) surface { return newMenuView(handle) },
		func(handle cgo.Handle) windows { return newPanels(handle) },
	)
}

func newTray(newSurface func(cgo.Handle) surface, newWindows func(cgo.Handle) windows) *Tray {
	created := &Tray{newSurface: newSurface, newWindows: newWindows, access: systemAccess, effects: systemEffects()}
	created.handle = cgo.NewHandle(created)
	return created
}

func (t *Tray) Run(ctx context.Context, actions tray.Actions) error {
	if !onMainThread() {
		return errors.New("the tray must run on the main thread")
	}
	if !t.setRunning(true) {
		return errors.New("the tray is already running")
	}
	defer t.setRunning(false)

	shown := t.newWindows(t.handle)
	defer shown.release()
	t.guide, t.answers = newGuide(shown), make(chan error, 1)
	t.effects.actions, t.effects.askServer = actions, t.guide.ask
	t.surface = t.newSurface(t.handle)
	defer t.surface.release()
	t.surface.show()
	t.render()

	stop := context.AfterFunc(ctx, stopRunLoop)
	defer stop()
	runLoop()
	return nil
}

func (t *Tray) Update(state tray.State) {
	t.mu.Lock()
	t.state = state
	running := t.running
	t.mu.Unlock()
	if running {
		renderOnMainThread(t.handle)
	}
}

func (t *Tray) setRunning(running bool) (changed bool) {
	t.mu.Lock()
	defer t.mu.Unlock()
	changed = t.running != running
	t.running = running
	return changed
}

func (t *Tray) current() (tray.State, bool) {
	t.mu.Lock()
	defer t.mu.Unlock()
	return t.state, t.running
}

func (t *Tray) render() {
	state, running := t.current()
	if !running {
		return
	}
	select {
	case err := <-t.answers:
		t.guide.answered(err)
	default:
	}
	granted := t.access()
	t.surface.render(menu(state, granted), iconFor(state, granted))
	t.guide.review(state)
}

func (t *Tray) submitServer(address string) {
	state, running := t.current()
	set, answers := t.effects.actions.SetServer, t.answers
	if !running || set == nil || !t.guide.submit(state) {
		return
	}
	go func() {
		answers <- set(strings.TrimSpace(address))
		renderOnMainThread(t.handle)
	}()
}

//export trayRender
func trayRender(handle C.uintptr_t) {
	cgo.Handle(handle).Value().(*Tray).render()
}

//export trayServerSubmitted
func trayServerSubmitted(handle C.uintptr_t, address *C.char) {
	cgo.Handle(handle).Value().(*Tray).submitServer(C.GoString(address))
}

//export trayCodeCopied
func trayCodeCopied(handle C.uintptr_t, code *C.char) {
	cgo.Handle(handle).Value().(*Tray).effects.copy(C.GoString(code))
}

//export trayRecoverySaved
func trayRecoverySaved(handle C.uintptr_t) {
	target := cgo.Handle(handle).Value().(*Tray)
	state, _ := target.current()
	target.effects.perform(commandDismissRecoveryCode, "", state)
}

//export trayItemChosen
func trayItemChosen(handle C.uintptr_t, chosen C.int, payload *C.char) {
	target := cgo.Handle(handle).Value().(*Tray)
	state, _ := target.current()
	target.effects.perform(command(chosen), C.GoString(payload), state)
}
