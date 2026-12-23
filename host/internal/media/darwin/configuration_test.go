//go:build darwin

package darwin

import (
	"testing"

	"github.com/coinbaselarper/opendesk/host/internal/media"
)

func TestStreamConfigurationFollowsTheConfig(t *testing.T) {
	size := media.Size{Width: 1662, Height: 1080}
	for _, hidden := range []bool{false, true} {
		want := media.Config{MaxSize: size, FPS: 48, HideCursor: hidden}
		if got := appliedConfiguration(size, want); got != want {
			t.Errorf("ScreenCaptureKit was given %+v, want %+v", got, want)
		}
	}
}
