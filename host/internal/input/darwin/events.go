//go:build darwin

package darwin

/*
#cgo LDFLAGS: -framework ApplicationServices -framework AppKit
#include "native.h"
*/
import "C"

import (
	"errors"
	"unicode/utf16"
)

type eventRef = C.CGEventRef

type point struct{ x, y float64 }

type mouseKind = C.CGEventType

const (
	mouseMoved   mouseKind = C.kCGEventMouseMoved
	leftDown     mouseKind = C.kCGEventLeftMouseDown
	leftUp       mouseKind = C.kCGEventLeftMouseUp
	leftDragged  mouseKind = C.kCGEventLeftMouseDragged
	rightDown    mouseKind = C.kCGEventRightMouseDown
	rightUp      mouseKind = C.kCGEventRightMouseUp
	rightDragged mouseKind = C.kCGEventRightMouseDragged
	otherDown    mouseKind = C.kCGEventOtherMouseDown
	otherUp      mouseKind = C.kCGEventOtherMouseUp
	otherDragged mouseKind = C.kCGEventOtherMouseDragged
)

type mouseEvent struct {
	kind           mouseKind
	at             point
	button         int
	clickCount     int
	deltaX, deltaY int
	flags          uint64
}

const maxTextUnits = 20

var errEventCreation = errors.New("CoreGraphics could not create the event")

type eventSource struct{ ref C.CGEventSourceRef }

func newEventSource() (eventSource, error) {
	ref := C.CGEventSourceCreate(C.kCGEventSourceStatePrivate)
	if ref == 0 {
		return eventSource{}, errors.New("CoreGraphics could not create an event source")
	}
	C.CGEventSourceSetLocalEventsSuppressionInterval(ref, 0)
	return eventSource{ref: ref}, nil
}

func (s eventSource) release() { C.CFRelease(C.CFTypeRef(s.ref)) }

func releaseEvent(event eventRef) { C.CFRelease(C.CFTypeRef(event)) }

func (s eventSource) keyboard(key uint16, down, repeat bool, modifiers uint64, isModifier bool) (eventRef, error) {
	event := C.CGEventCreateKeyboardEvent(s.ref, C.CGKeyCode(key), C.bool(down))
	if event == 0 {
		return 0, errEventCreation
	}
	intrinsic := C.CGEventFlags(C.kCGEventFlagMaskNonCoalesced)
	if !isModifier {
		intrinsic |= C.kCGEventFlagMaskNumericPad | C.kCGEventFlagMaskSecondaryFn
	}
	C.CGEventSetFlags(event, C.CGEventGetFlags(event)&intrinsic|C.CGEventFlags(modifiers))
	if repeat {
		C.CGEventSetIntegerValueField(event, C.kCGKeyboardEventAutorepeat, 1)
	}
	return event, nil
}

func (s eventSource) text(units []uint16, down bool) (eventRef, error) {
	event, err := s.keyboard(0, down, false, 0, false)
	if err != nil {
		return 0, err
	}
	C.CGEventKeyboardSetUnicodeString(event, C.UniCharCount(len(units)), (*C.UniChar)(&units[0]))
	return event, nil
}

func textChunks(text string) [][]uint16 {
	var chunks [][]uint16
	var chunk []uint16
	for _, character := range text {
		units := utf16.AppendRune(nil, character)
		if len(chunk)+len(units) > maxTextUnits {
			chunks, chunk = append(chunks, chunk), nil
		}
		chunk = append(chunk, units...)
	}
	if len(chunk) > 0 {
		chunks = append(chunks, chunk)
	}
	return chunks
}

func (s eventSource) mouse(m mouseEvent) (eventRef, error) {
	location := C.CGPointMake(C.CGFloat(m.at.x), C.CGFloat(m.at.y))
	event := C.CGEventCreateMouseEvent(s.ref, m.kind, location, C.CGMouseButton(m.button))
	if event == 0 {
		return 0, errEventCreation
	}
	C.CGEventSetFlags(event, C.CGEventFlags(m.flags))
	C.CGEventSetIntegerValueField(event, C.kCGMouseEventClickState, C.int64_t(m.clickCount))
	C.CGEventSetIntegerValueField(event, C.kCGMouseEventDeltaX, C.int64_t(m.deltaX))
	C.CGEventSetIntegerValueField(event, C.kCGMouseEventDeltaY, C.int64_t(m.deltaY))
	return event, nil
}

func (s eventSource) scroll(at point, vertical, horizontal int32, flags uint64) (eventRef, error) {
	event := C.CGEventCreateScrollWheelEvent2(s.ref, C.kCGScrollEventUnitPixel, 2,
		C.int32_t(vertical), C.int32_t(horizontal), 0)
	if event == 0 {
		return 0, errEventCreation
	}
	C.CGEventSetLocation(event, C.CGPointMake(C.CGFloat(at.x), C.CGFloat(at.y)))
	C.CGEventSetFlags(event, C.CGEventFlags(flags))
	return event, nil
}

func mediaKeyEvent(keyType int, down, repeat bool) (eventRef, error) {
	event := C.createMediaEvent(C.int(keyType), C.bool(down), C.bool(repeat))
	if event == 0 {
		return 0, errEventCreation
	}
	return event, nil
}
