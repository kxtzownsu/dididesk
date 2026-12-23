//go:build darwin

package darwin

/*
#include "native.h"
*/
import "C"

import "unicode/utf16"

const (
	keyDown       = C.kCGEventKeyDown
	keyUp         = C.kCGEventKeyUp
	flagsChanged  = C.kCGEventFlagsChanged
	scrolled      = C.kCGEventScrollWheel
	systemDefined = 14
)

type snapshot struct {
	kind           C.CGEventType
	keyCode        int
	flags          uint64
	repeat         bool
	at             point
	button         int
	clickCount     int
	deltaX, deltaY int
	scrollX        int
	scrollY        int
	media          int
	text           string
}

func takeSnapshot(event eventRef) snapshot {
	field := func(name C.CGEventField) int { return int(C.CGEventGetIntegerValueField(event, name)) }
	location := C.CGEventGetLocation(event)
	taken := snapshot{
		kind:  C.CGEventGetType(event),
		flags: uint64(C.CGEventGetFlags(event)) &^ uint64(C.kCGEventFlagMaskNonCoalesced),
		at:    point{float64(location.x), float64(location.y)},
	}
	switch taken.kind {
	case keyDown, keyUp, flagsChanged:
		taken.keyCode = field(C.kCGKeyboardEventKeycode)
		taken.repeat = field(C.kCGKeyboardEventAutorepeat) != 0
		taken.text = eventText(event)
	case scrolled:
		taken.scrollY = field(C.kCGScrollWheelEventPointDeltaAxis1)
		taken.scrollX = field(C.kCGScrollWheelEventPointDeltaAxis2)
	case systemDefined:
		taken.media = int(C.mediaEventData(event))
		taken.flags = 0
	default:
		taken.button = field(C.kCGMouseEventButtonNumber)
		taken.clickCount = field(C.kCGMouseEventClickState)
		taken.deltaX = field(C.kCGMouseEventDeltaX)
		taken.deltaY = field(C.kCGMouseEventDeltaY)
	}
	return taken
}

func eventText(event eventRef) string {
	var units [64]uint16
	var length C.UniCharCount
	C.CGEventKeyboardGetUnicodeString(event, C.UniCharCount(len(units)), &length, (*C.UniChar)(&units[0]))
	return string(utf16.Decode(units[:length]))
}
