//go:build darwin

package darwin

import (
	"math"
	"sync"

	"github.com/lucideproxy/opendesk/host/internal/media"
)

type displayState struct {
	identifier uint32
	pixels     media.Size
	isVirtual  bool
	revision   int
}

type displayChange int

const (
	displaySteady displayChange = iota
	displayReplaced
	displayDisturbed
)

type geometry struct {
	width        float64
	height       float64
	contentScale float64
	displayScale float64
}

type displayWatch struct {
	expected displayState
	current  func() displayState

	mutex    sync.Mutex
	surface  media.Size
	geometry geometry
	moved    bool
}

func newDisplayWatch(current func() displayState) *displayWatch {
	return &displayWatch{expected: current(), current: current}
}

func (w *displayWatch) change() displayChange {
	w.mutex.Lock()
	moved := w.moved
	w.mutex.Unlock()
	current := w.current()
	switch {
	case current.revision != w.expected.revision:
		return displayReplaced
	case moved || current != w.expected:
		return displayDisturbed
	default:
		return displaySteady
	}
}

func (w *displayWatch) pictureShown(surface media.Size, shown geometry) {
	if !shown.complete() {
		return
	}
	w.mutex.Lock()
	defer w.mutex.Unlock()
	if surface != w.surface {
		w.surface, w.geometry = surface, shown
		return
	}
	if !shown.matches(w.geometry) {
		w.moved = true
	}
}

func (g geometry) complete() bool {
	return g.width > 0 && g.height > 0 && g.contentScale > 0 && g.displayScale > 0
}

func (g geometry) matches(other geometry) bool {
	return isClose(g.width, other.width) && isClose(g.height, other.height) &&
		isClose(g.contentScale, other.contentScale) && isClose(g.displayScale, other.displayScale)
}

func isClose(a, b float64) bool { return math.Abs(a-b) <= 0.01*max(a, b) }
