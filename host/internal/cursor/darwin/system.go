//go:build darwin

package darwin

/*
#cgo CFLAGS: -mmacosx-version-min=13.0 -fobjc-arc -Wall
#cgo LDFLAGS: -framework AppKit -framework CoreGraphics -framework CoreFoundation
#include "native.h"
*/
import "C"

import (
	"errors"
	"unsafe"

	displaydarwin "github.com/lucideproxy/opendesk/host/internal/display/darwin"
)

type point struct{ x, y float64 }

type display struct {
	origin        point
	width, height float64
}

type system struct {
	sharedDisplay func() (display, error)
	location      func() (point, error)
	visible       func() bool
	readLook      func(*look) error
}

func macSystem(shared *displaydarwin.Shared) system {
	return system{
		sharedDisplay: func() (display, error) { return areaOf(shared) },
		location:      cursorLocation,
		visible:       func() bool { return bool(C.od_cursor_visible()) },
		readLook:      readLook,
	}
}

func areaOf(shared *displaydarwin.Shared) (display, error) {
	shown, err := shared.Current()
	return display{origin: point{shown.X, shown.Y}, width: shown.Width, height: shown.Height}, err
}

func cursorLocation() (point, error) {
	var location C.CGPoint
	if !C.od_cursor_location(&location) {
		return point{}, errors.New("CoreGraphics could not read the cursor position")
	}
	return point{float64(location.x), float64(location.y)}, nil
}

func readLook(into *look) error {
	var image C.CursorImage
	buffer := into.buffer()
	switch C.od_cursor_read(&image, (*C.uint8_t)(unsafe.Pointer(unsafe.SliceData(buffer))), maxPixelSide) {
	case C.CursorRead:
	case C.CursorMissing:
		return errors.New("macOS reported no system cursor")
	default:
		return errors.New("the system cursor image could not be drawn")
	}
	into.width, into.height = float64(image.width), float64(image.height)
	into.hotspot = point{float64(image.hotspotX), float64(image.hotspotY)}
	into.pixels.resize(int(image.pixelWidth), int(image.pixelHeight))
	return nil
}

func scalePixels(source bitmap, width, height int) (bitmap, error) {
	target := newBitmap(width, height)
	if !C.od_cursor_scale(
		(*C.uint8_t)(unsafe.Pointer(unsafe.SliceData(source.data))), C.int(source.width), C.int(source.height),
		(*C.uint8_t)(unsafe.Pointer(unsafe.SliceData(target.data))), C.int(width), C.int(height),
	) {
		return bitmap{}, errors.New("CoreGraphics could not scale the cursor")
	}
	return target, nil
}
