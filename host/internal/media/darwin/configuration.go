//go:build darwin

package darwin

/*
#include "capture.h"
*/
import "C"

import "github.com/coinbaselarper/opendesk/host/internal/media"

func nativeSettings(size media.Size, config media.Config) C.od_capture_settings {
	return C.od_capture_settings{
		width:       C.int(size.Width),
		height:      C.int(size.Height),
		fps:         C.int(config.FPS),
		hide_cursor: C.bool(config.HideCursor),
	}
}

func appliedConfiguration(size media.Size, config media.Config) media.Config {
	applied := C.od_configuration_round_trip(nativeSettings(size, config))
	return media.Config{
		MaxSize:    media.Size{Width: int(applied.width), Height: int(applied.height)},
		FPS:        int(applied.fps),
		HideCursor: bool(applied.hide_cursor),
	}
}
