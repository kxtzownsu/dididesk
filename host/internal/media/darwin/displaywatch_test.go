//go:build darwin

package darwin

import (
	"testing"

	"github.com/coinbaselarper/opendesk/host/internal/media"
)

func TestDisplayWatch(t *testing.T) {
	small, large := media.Size{Width: 1280, Height: 720}, media.Size{Width: 1920, Height: 1080}
	first := geometry{width: 640, height: 360, contentScale: 0.5, displayScale: 2}
	otherMode := geometry{width: 640, height: 360, contentScale: 0.4, displayScale: 2}
	resized := geometry{width: 960, height: 540, contentScale: 0.75, displayScale: 2}
	type shown struct {
		surface  media.Size
		geometry geometry
	}
	cases := map[string]struct {
		pictures []shown
		want     bool
	}{
		"steady":                     {[]shown{{small, first}, {small, first}}, false},
		"scaled from another mode":   {[]shown{{small, first}, {small, otherMode}}, true},
		"our own resize":             {[]shown{{small, first}, {large, resized}, {large, resized}}, false},
		"geometry goes missing":      {[]shown{{small, first}, {small, geometry{}}, {small, first}}, false},
		"geometry missing at first":  {[]shown{{small, geometry{}}, {small, first}, {small, first}}, false},
		"geometry partly missing":    {[]shown{{small, first}, {small, geometry{width: 640, height: 360}}}, false},
		"change after missing parts": {[]shown{{small, geometry{}}, {small, first}, {small, otherMode}}, true},
	}
	for name, test := range cases {
		watch := newDisplayWatch(func() displayState { return displayState{} })
		for _, picture := range test.pictures {
			watch.pictureShown(picture.surface, picture.geometry)
		}
		if got := watch.changed(); got != test.want {
			t.Errorf("%s: changed is %v", name, got)
		}
	}
}

func TestDisplayChangeDuringStartupIsNoticed(t *testing.T) {
	state := displayState{identifier: 1, pixels: media.Size{Width: 3024, Height: 1964}}
	watch := newDisplayWatch(func() displayState { return state })
	if watch.changed() {
		t.Fatal("nothing changed yet")
	}
	state.pixels = media.Size{Width: 1920, Height: 1080}
	if !watch.changed() {
		t.Fatal("a mode change before the first picture was missed")
	}
}
