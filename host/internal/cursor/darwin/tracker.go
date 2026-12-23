//go:build darwin

package darwin

import "github.com/coinbaselarper/opendesk/host/internal/cursor"

const restingReadsPerFullRead = 6

type tracker struct {
	system    system
	shapes    *shapeReader
	screen    display
	at        point
	shape     *cursor.Shape
	untilFull int
}

func newTracker(s system) *tracker { return &tracker{system: s, shapes: newShapeReader(s.readLook)} }

func (t *tracker) read() (cursor.State, error) {
	at, err := t.system.location()
	if err != nil {
		t.untilFull = 0
		return cursor.State{}, err
	}
	refreshScreen := t.untilFull == 0
	if refreshScreen {
		if t.screen, err = t.system.mainDisplay(); err != nil {
			return cursor.State{}, err
		}
	}
	x, y := t.screen.normalize(at)
	if !t.system.visible() || !t.screen.contains(at) {
		t.shape = nil
	} else if refreshScreen || at != t.at || t.shape == nil {
		if t.shape, err = t.shapes.current(); err != nil {
			t.untilFull = 0
			return cursor.State{}, err
		}
	}
	t.at = at
	if refreshScreen {
		t.untilFull = restingReadsPerFullRead
	}
	t.untilFull--
	return cursor.State{Shape: t.shape, X: x, Y: y, DisplayWidth: t.screen.width}, nil
}

func (d display) contains(p point) bool {
	return p.x >= d.origin.x && p.x < d.origin.x+d.width &&
		p.y >= d.origin.y && p.y < d.origin.y+d.height
}

func (d display) normalize(p point) (x, y float64) {
	return min(max((p.x-d.origin.x)/d.width, 0), 1), min(max((p.y-d.origin.y)/d.height, 0), 1)
}
