//go:build darwin

package darwin

/*
#include <stdlib.h>
#include "window.h"
*/
import "C"

import (
	"runtime/cgo"
	"unsafe"
)

type panels struct{ server, code, recovery unsafe.Pointer }

var _ windows = panels{}

func newPanels(handle cgo.Handle) panels {
	return panels{
		server:   C.trayServerPanelCreate(C.uintptr_t(handle)),
		code:     C.trayCodePanelCreate(C.uintptr_t(handle)),
		recovery: C.trayRecoveryPanelCreate(C.uintptr_t(handle)),
	}
}

func (p panels) release() {
	C.trayPanelRelease(p.server)
	C.trayPanelRelease(p.code)
	C.trayPanelRelease(p.recovery)
}

func (p panels) askServer(address string) {
	p.fillServer(address)
	C.trayPanelPresent(p.server, true)
}

func (p panels) fillServer(address string) {
	withCString(address, func(value *C.char) { C.trayServerPanelFill(p.server, value) })
}

func (p panels) serverPending() { C.trayServerPanelPending(p.server) }

func (p panels) serverFailed(message string) {
	withCString(message, func(value *C.char) { C.trayServerPanelFailed(p.server, value) })
}

func (p panels) closeServer() { C.trayPanelClose(p.server) }

func (p panels) showCode(code, address string, takeFocus bool) {
	p.fillCode(code, address)
	C.trayPanelPresent(p.code, C.bool(takeFocus))
}

func (p panels) updateCode(code, address string) {
	if bool(C.trayPanelPresented(p.code)) {
		p.fillCode(code, address)
	}
}

func (p panels) fillCode(code, address string) {
	withCString(code, func(value *C.char) {
		withCString(address, func(page *C.char) { C.trayCodePanelFill(p.code, value, page) })
	})
}

func (p panels) closeCode() bool { return bool(C.trayPanelClose(p.code)) }

func (p panels) showRecovery(code string, takeFocus bool) {
	p.fillRecovery(code)
	C.trayPanelPresent(p.recovery, C.bool(takeFocus))
}

func (p panels) fillRecovery(code string) {
	withCString(code, func(value *C.char) { C.trayRecoveryPanelFill(p.recovery, value) })
}

func (p panels) closeRecovery() bool { return bool(C.trayPanelClose(p.recovery)) }

func describePanel(panel unsafe.Pointer) string { return takeString(C.trayPanelDescribe(panel)) }

func typeInto(panel unsafe.Pointer, text string) {
	withCString(text, func(value *C.char) { C.trayPanelType(panel, value) })
}

func clickIn(panel unsafe.Pointer, button string) {
	withCString(button, func(title *C.char) { C.trayPanelClick(panel, title) })
}

func editShortcuts() string { return takeString(C.trayEditShortcuts()) }
