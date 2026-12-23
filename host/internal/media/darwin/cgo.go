//go:build darwin

package darwin

/*
#cgo CFLAGS: -mmacosx-version-min=13.0 -fobjc-arc -Wall
#cgo LDFLAGS: -mmacosx-version-min=13.0
#cgo LDFLAGS: -framework Foundation -framework CoreFoundation -framework CoreGraphics
#cgo LDFLAGS: -framework CoreMedia -framework CoreVideo -framework VideoToolbox -framework ScreenCaptureKit -framework IOKit
*/
import "C"
