//go:build darwin

package darwin

/*
#include "native.h"
*/
import "C"

import (
	"errors"
	"time"
)

type display struct {
	origin        point
	width, height float64
	scale         float64
}

type system struct {
	trusted             func() bool
	mainDisplay         func() (display, error)
	cursor              func() (point, error)
	post                func(eventRef)
	now                 func() time.Time
	doubleClickInterval time.Duration
}

func macSystem() system {
	return system{
		trusted:             func() bool { return C.AXIsProcessTrusted() != 0 },
		mainDisplay:         mainDisplay,
		cursor:              cursorLocation,
		post:                func(event eventRef) { C.CGEventPost(C.kCGHIDEventTap, event) },
		now:                 time.Now,
		doubleClickInterval: time.Duration(float64(C.doubleClickSeconds()) * float64(time.Second)),
	}
}

func mainDisplay() (display, error) {
	id := C.CGMainDisplayID()
	bounds := C.CGDisplayBounds(id)
	if bounds.size.width <= 0 || bounds.size.height <= 0 {
		return display{}, errors.New("there is no main display")
	}
	scale := 1.0
	if mode := C.CGDisplayCopyDisplayMode(id); mode != 0 {
		defer C.CGDisplayModeRelease(mode)
		if points := C.CGDisplayModeGetWidth(mode); points > 0 {
			scale = float64(C.CGDisplayModeGetPixelWidth(mode)) / float64(points)
		}
	}
	return display{
		origin: point{float64(bounds.origin.x), float64(bounds.origin.y)},
		width:  float64(bounds.size.width),
		height: float64(bounds.size.height),
		scale:  scale,
	}, nil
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
