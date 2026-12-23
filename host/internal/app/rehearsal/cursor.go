package rehearsal

import (
	"bytes"
	"context"
	"fmt"
	"image"
	"image/color"
	"image/png"

	"github.com/coinbaselarper/opendesk/host/internal/cursor"
)

var shapes = [...]drawing{
	{width: 16, height: 24, covers: func(x, y int) bool { return x*3 <= y*2 }},
	{width: 20, height: 20, hotspot: 10, covers: func(x, y int) bool { return (x-10)*(x-10)+(y-10)*(y-10) <= 80 }},
}

type drawing struct {
	width, height int
	hotspot       float64
	covers        func(x, y int) bool
}

type observer struct{ changed chan struct{} }

func (o *observer) wake() {
	select {
	case o.changed <- struct{}{}:
	default:
	}
}

type Cursor struct{ stage *Stage }

func (s *Stage) Cursor() Cursor { return Cursor{stage: s} }

func (c Cursor) Watch(ctx context.Context, changed func(cursor.State)) error {
	var drawn [len(shapes)]*cursor.Shape
	for index, shape := range shapes {
		var err error
		if drawn[index], err = shape.draw(); err != nil {
			return fmt.Errorf("%w: %w", cursor.ErrUnavailable, err)
		}
	}
	watching := &observer{changed: make(chan struct{}, 1)}
	c.stage.observe(watching)
	defer c.stage.forget(watching)
	for {
		x, y, shape := c.stage.look()
		changed(cursor.State{Shape: drawn[shape], X: x, Y: y, DisplayWidth: displayWidth})
		select {
		case <-ctx.Done():
			return nil
		case <-watching.changed:
		}
	}
}

func (s *Stage) observe(watching *observer) {
	s.lock.Lock()
	defer s.lock.Unlock()
	s.observers[watching] = struct{}{}
}

func (s *Stage) forget(watching *observer) {
	s.lock.Lock()
	defer s.lock.Unlock()
	delete(s.observers, watching)
}

func (s *Stage) look() (x, y float64, shape int) {
	s.lock.Lock()
	defer s.lock.Unlock()
	return s.x, s.y, s.shape
}

func (d drawing) draw() (*cursor.Shape, error) {
	picture := image.NewNRGBA(image.Rect(0, 0, d.width, d.height))
	for y := range d.height {
		for x := range d.width {
			if d.covers(x, y) {
				picture.Set(x, y, color.White)
			}
		}
	}
	var encoded bytes.Buffer
	if err := png.Encode(&encoded, picture); err != nil {
		return nil, fmt.Errorf("draw a cursor: %w", err)
	}
	return &cursor.Shape{
		PNG: encoded.Bytes(), Width: float64(d.width), Height: float64(d.height), HotspotX: d.hotspot, HotspotY: d.hotspot,
	}, nil
}
