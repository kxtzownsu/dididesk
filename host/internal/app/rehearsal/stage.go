package rehearsal

import (
	"sync"
)

const (
	displayWidth  = 1920
	displayHeight = 1080
)

type Stage struct {
	lock      sync.Mutex
	x, y      float64
	shape     int
	observers map[*observer]struct{}
}

func NewStage() *Stage {
	return &Stage{x: 0.5, y: 0.5, observers: map[*observer]struct{}{}}
}

func (s *Stage) moveTo(x, y float64) {
	s.change(func() { s.x, s.y = clamp(x), clamp(y) })
}

func (s *Stage) moveBy(dx, dy int) {
	s.change(func() {
		s.x = clamp(s.x + float64(dx)/displayWidth)
		s.y = clamp(s.y + float64(dy)/displayHeight)
	})
}

func (s *Stage) press() {
	s.change(func() { s.shape = (s.shape + 1) % len(shapes) })
}

func (s *Stage) change(apply func()) {
	s.lock.Lock()
	defer s.lock.Unlock()
	apply()
	for watching := range s.observers {
		watching.wake()
	}
}

func clamp(fraction float64) float64 { return min(max(fraction, 0), 1) }
