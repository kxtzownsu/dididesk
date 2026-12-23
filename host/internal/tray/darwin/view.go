//go:build darwin

package darwin

/*
#cgo CFLAGS: -fobjc-arc
#cgo LDFLAGS: -framework AppKit
#include <stdlib.h>
#include "menu.h"
*/
import "C"

import (
	"runtime/cgo"
	"strings"
	"unsafe"
)

const generalPasteboard = ""

type menuView struct{ ref unsafe.Pointer }

func newMenuView(handle cgo.Handle) menuView {
	return menuView{ref: C.trayViewCreate(C.uintptr_t(handle))}
}

func (v menuView) release() { C.trayViewRelease(v.ref) }

func (v menuView) show() { C.trayViewShowStatusItem(v.ref) }

func (v menuView) render(items []item, image icon) {
	C.trayViewClear(v.ref)
	for _, entry := range items {
		if entry.separator {
			C.trayViewAddSeparator(v.ref)
			continue
		}
		withCString(entry.title, func(title *C.char) {
			withCString(entry.payload, func(payload *C.char) {
				C.trayViewAddItem(v.ref, title, C.int(entry.command), payload)
			})
		})
	}
	v.setIcon(image)
}

func (v menuView) setIcon(image icon) (found bool) {
	withCString(image.symbol, func(symbol *C.char) {
		withCString(image.description, func(description *C.char) {
			found = bool(C.trayViewSetIcon(v.ref, symbol, description, C.bool(image.dimmed)))
		})
	})
	return found
}

func (v menuView) titles() []string {
	titles := make([]string, C.trayViewItemCount(v.ref))
	for index := range titles {
		titles[index] = takeString(C.trayViewItemTitle(v.ref, C.int(index)))
	}
	return titles
}

func (v menuView) choose(index int) { C.trayViewChooseItem(v.ref, C.int(index)) }

func copyText(pasteboard, text string) {
	withCString(pasteboard, func(name *C.char) {
		withCString(text, func(value *C.char) { C.trayCopyText(name, value) })
	})
}

func takePasteboardText(pasteboard string) (text string) {
	withCString(pasteboard, func(name *C.char) { text = takeString(C.trayTakeText(name)) })
	return text
}

func openURL(url string) {
	withCString(url, func(value *C.char) { C.trayOpenURL(value) })
}

func onMainThread() bool { return bool(C.trayOnMainThread()) }

func runLoop() { C.trayRunLoop() }

func stopRunLoop() { C.trayStopRunLoop() }

func renderOnMainThread(handle cgo.Handle) { C.trayRenderOnMainThread(C.uintptr_t(handle)) }

func withCString(text string, use func(*C.char)) {
	value := C.CString(strings.ToValidUTF8(text, "\uFFFD"))
	defer C.free(unsafe.Pointer(value))
	use(value)
}

func takeString(value *C.char) string {
	defer C.free(unsafe.Pointer(value))
	return C.GoString(value)
}
