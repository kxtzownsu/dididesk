package cursor

import (
	"context"
	"errors"
)

var ErrUnavailable = errors.New("system cursor is unavailable")

type Shape struct {
	PNG      []byte
	Width    float64
	Height   float64
	HotspotX float64
	HotspotY float64
}

type State struct {
	Shape        *Shape
	X            float64
	Y            float64
	DisplayWidth float64
}

type Watcher interface {
	Watch(ctx context.Context, changed func(State)) error
}
