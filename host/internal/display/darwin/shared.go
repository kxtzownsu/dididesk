//go:build darwin

package darwin

import (
	"errors"
	"math"
	"sync"
	"time"

	"github.com/lucideproxy/opendesk/host/internal/display"
)

const rearrangeLimit = 3 * time.Second

var errNoDisplay = errors.New("there is no display to share")

type Display struct {
	ID            uint32
	X, Y          float64
	Width, Height float64
	Scale         float64
	IsVirtual     bool
	Revision      int
}

type Shared struct {
	screens screens

	lock     sync.Mutex
	monitor  uint32
	size     display.Size
	revision int
	changing time.Time
}

func NewShared() *Shared { return &Shared{screens: macScreens()} }

func (s *Shared) Current() (Display, error) {
	s.lock.Lock()
	monitor, size, revision := s.monitor, s.size, s.revision
	s.lock.Unlock()
	if monitor != 0 {
		if area := s.screens.bounds(monitor); !area.isEmpty() {
			scale := s.screens.mode(monitor).virtualScale(area, size)
			return area.display(monitor, scale, true, revision), nil
		}
	}
	main := s.screens.main()
	area := s.screens.bounds(main)
	if area.isEmpty() {
		return Display{}, errNoDisplay
	}
	return area.display(main, s.screens.mode(main).scale(), false, revision), nil
}

func (s *Shared) IsChanging() bool {
	s.lock.Lock()
	defer s.lock.Unlock()
	return !s.changing.IsZero() && time.Since(s.changing) < rearrangeLimit
}

func (s *Shared) rearrange() (finished func()) {
	mark := func(at time.Time) {
		s.lock.Lock()
		defer s.lock.Unlock()
		s.changing = at
	}
	mark(time.Now())
	return func() { mark(time.Time{}) }
}

func (s *Shared) use(monitor uint32, size display.Size) {
	s.lock.Lock()
	defer s.lock.Unlock()
	s.monitor, s.size = monitor, size
	s.revision++
}

func (d Display) Pixels() (width, height int) {
	return int(math.Round(d.Width * d.Scale)), int(math.Round(d.Height * d.Scale))
}
