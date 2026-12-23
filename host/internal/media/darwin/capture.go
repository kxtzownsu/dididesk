//go:build darwin

package darwin

/*
#include "capture.h"
*/
import "C"

import (
	"fmt"
	"runtime/cgo"
	"time"
	"unsafe"

	"github.com/coinbaselarper/opendesk/host/internal/media"
)

var (
	errStoppedByUser = fmt.Errorf("%w: screen sharing was stopped on the computer", media.ErrUnavailable)
	errNoDisplay     = fmt.Errorf("%w: no display was found", media.ErrUnavailable)
)

type captureReceiver struct {
	waiting mailbox
	stopped chan error
}

type displayCapture interface {
	size() media.Size
	stopped() <-chan error
	displayChanged() bool
	setFrameRate(fps int) error
	stop()
}

type screenCapture struct {
	native   unsafe.Pointer
	handle   cgo.Handle
	receiver *captureReceiver
	pixels   media.Size
}

func screenCapturePermitted() bool { return bool(C.od_capture_permitted()) }

func startScreenCapture(waiting mailbox, config media.Config) (displayCapture, error) {
	var display C.od_display
	if err := captureError(C.od_display_find(&display)); err != nil {
		return nil, fmt.Errorf("find main display: %w", err)
	}
	defer C.od_display_release(display)
	size := fit(media.Size{Width: int(display.width), Height: int(display.height)}, config.MaxSize)
	receiver := &captureReceiver{waiting: waiting, stopped: make(chan error, 1)}
	capture := &screenCapture{handle: cgo.NewHandle(receiver), receiver: receiver, pixels: size}
	failure := C.od_capture_start(display, nativeSettings(size, config), C.uintptr_t(capture.handle), &capture.native)
	if err := captureError(failure); err != nil {
		capture.handle.Delete()
		return nil, fmt.Errorf("start screen capture: %w", err)
	}
	return capture, nil
}

func (s *screenCapture) size() media.Size { return s.pixels }

func (s *screenCapture) stopped() <-chan error { return s.receiver.stopped }

func (s *screenCapture) displayChanged() bool { return bool(C.od_capture_display_changed(s.native)) }

func (s *screenCapture) setFrameRate(fps int) error {
	return captureError(C.od_capture_set_frame_rate(s.native, C.int(fps)))
}

func (s *screenCapture) stop() {
	C.od_capture_stop(s.native)
	s.handle.Delete()
}

//export odPictureCaptured
func odPictureCaptured(receiver C.uintptr_t, buffer *C.struct___CVBuffer, age C.int64_t) {
	cgo.Handle(receiver).Value().(*captureReceiver).waiting.put(picture{
		surface:    &surface{buffer: buffer},
		capturedAt: time.Now().Add(-time.Duration(age)),
	})
}

//export odCaptureStopped
func odCaptureStopped(receiver C.uintptr_t, failure *C.od_failure) {
	select {
	case cgo.Handle(receiver).Value().(*captureReceiver).stopped <- captureError(*failure):
	default:
	}
}

func captureError(failure C.od_failure) error {
	switch failure.kind {
	case C.OD_FAILURE_NONE:
		return nil
	case C.OD_FAILURE_PERMISSION:
		return media.ErrPermission
	case C.OD_FAILURE_STOPPED_BY_USER:
		return errStoppedByUser
	case C.OD_FAILURE_NO_DISPLAY:
		return errNoDisplay
	default:
		return fmt.Errorf("%w: %s", media.ErrUnavailable, C.GoString(&failure.message[0]))
	}
}
