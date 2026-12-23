//go:build darwin

package darwin

import (
	"context"
	"errors"
	"sync"
	"testing"
	"testing/synctest"
	"time"

	"github.com/lucideproxy/opendesk/host/internal/cursor"
)

var errNoCursor = errors.New("no cursor")

type fakeMac struct {
	handover   sync.Mutex
	screen     display
	at         point
	hidden     bool
	missing    int
	lookNumber byte
	lookReads  int
}

func newFakeMac() *fakeMac {
	return &fakeMac{
		screen:     display{origin: point{0, 0}, width: 1000, height: 500},
		at:         point{250, 250},
		lookNumber: 1,
	}
}

func (f *fakeMac) system() system {
	return system{
		sharedDisplay: func() (display, error) { return f.screen, nil },
		location:      f.location,
		visible:       func() bool { return !f.hidden },
		readLook:      f.readLook,
	}
}

func (f *fakeMac) publish() {
	f.handover.Lock()
	defer f.handover.Unlock()
}

func (f *fakeMac) location() (point, error) {
	f.publish()
	return f.at, nil
}

func (f *fakeMac) readLook(into *look) error {
	f.lookReads++
	if f.missing > 0 {
		f.missing--
		return errNoCursor
	}
	into.width, into.height, into.hotspot = 8, 8, point{1, 2}
	into.pixels.resize(16, 16)
	for index := range into.pixels.data {
		into.pixels.data[index] = 255
	}
	into.pixels.data[0] = f.lookNumber
	return nil
}

type watch struct {
	t      *testing.T
	mac    *fakeMac
	states []cursor.State
	cancel context.CancelFunc
	done   chan error
}

func startWatch(t *testing.T, mac *fakeMac) *watch {
	t.Helper()
	ctx, cancel := context.WithCancel(t.Context())
	w := &watch{t: t, mac: mac, cancel: cancel, done: make(chan error, 1)}
	watcher := &Watcher{system: mac.system()}
	go func() {
		w.done <- watcher.Watch(ctx, func(state cursor.State) { w.states = append(w.states, state) })
	}()
	synctest.Wait()
	return w
}

func (w *watch) pass(duration time.Duration) {
	w.mac.publish()
	time.Sleep(duration)
	synctest.Wait()
}

func (w *watch) take() []cursor.State {
	states := w.states
	w.states = nil
	return states
}

func (w *watch) only() cursor.State {
	w.t.Helper()
	states := w.take()
	if len(states) != 1 {
		w.t.Fatalf("delivered %d states, want 1: %+v", len(states), states)
	}
	return states[0]
}

func (w *watch) stop() {
	w.t.Helper()
	w.cancel()
	synctest.Wait()
	select {
	case err := <-w.done:
		if err != nil {
			w.t.Errorf("cancelled watch returned %v", err)
		}
	default:
		w.t.Fatal("watch kept running after cancellation")
	}
}
