//go:build darwin

package darwin

/*
#cgo CFLAGS: -fobjc-arc
#cgo LDFLAGS: -framework Foundation -framework ServiceManagement
#include <stdlib.h>
#include "loginitem.h"
*/
import "C"

import (
	"errors"
	"unsafe"
)

type status int

const (
	statusNotRegistered    status = C.loginItemNotRegistered
	statusEnabled          status = C.loginItemEnabled
	statusRequiresApproval status = C.loginItemRequiresApproval
	statusNotFound         status = C.loginItemNotFound
)

type mainApp struct{}

func inAppBundle() bool { return bool(C.loginItemInAppBundle()) }

func (mainApp) status() status { return status(C.loginItemStatus()) }

func (mainApp) register() error { return takeError(C.loginItemRegister()) }

func (mainApp) unregister() error { return takeError(C.loginItemUnregister()) }

func takeError(message *C.char) error {
	if message == nil {
		return nil
	}
	defer C.free(unsafe.Pointer(message))
	return errors.New(C.GoString(message))
}
