//go:build darwin

package darwin

/*
#include "native.h"
*/
import "C"

import (
	"errors"
	"time"

	displaydarwin "github.com/lucideproxy/opendesk/host/internal/display/darwin"
)

type display struct {
	origin        point
	width, height float64
	scale         float64
}

type system struct {
	trusted             func() bool
	sharedDisplay       func() (display, error)
	cursor              func() (point, error)
	post                func(eventRef)
	now                 func() time.Time
	doubleClickInterval time.Duration
}

func macSystem(shared *displaydarwin.Shared) system {
	return system{
		trusted:             func() bool { return C.AXIsProcessTrusted() != 0 },
		sharedDisplay:       func() (display, error) { return areaOf(shared) },
		cursor:              cursorLocation,
		post:                func(event eventRef) { C.CGEventPost(C.kCGHIDEventTap, event) },
		now:                 time.Now,
		doubleClickInterval: time.Duration(float64(C.doubleClickSeconds()) * float64(time.Second)),
	}
}

func areaOf(shared *displaydarwin.Shared) (display, error) {
	shown, err := shared.Current()
	return display{origin: point{shown.X, shown.Y}, width: shown.Width, height: shown.Height, scale: shown.Scale}, err
}

func cursorLocation() (point, error) {
	event := C.CGEventCreate(0)
	if event == 0 {
		return point{}, errors.New("CoreGraphics could not read the cursor position")
	}
	defer releaseEvent(event)
	location := C.CGEventGetLocation(event)
	return point{float64(location.x), float64(location.y)}, nil
}
