//go:build darwin

package darwin

import (
	"bytes"
	"errors"
	"testing"

	"github.com/lucideproxy/opendesk/host/internal/media"
	"github.com/lucideproxy/opendesk/host/internal/media/darwin/decoder"
)

func TestReplaceLengthsWithStartCodes(t *testing.T) {
	units := []byte{0, 0, 0, 2, 0x65, 9, 0, 0, 0, 1, 0x41}
	if err := replaceLengthsWithStartCodes(units); err != nil {
		t.Fatal(err)
	}
	if want := []byte{0, 0, 0, 1, 0x65, 9, 0, 0, 0, 1, 0x41}; !bytes.Equal(units, want) {
		t.Fatalf("got %v", units)
	}
	for _, malformed := range [][]byte{{0, 0, 0}, {0, 0, 0, 0}, {0, 0, 0, 5, 1}, {255, 255, 255, 255, 1}} {
		if err := replaceLengthsWithStartCodes(malformed); !errors.Is(err, errMalformedUnits) {
			t.Fatalf("%v returned %v", malformed, err)
		}
	}
}

func TestFit(t *testing.T) {
	cases := map[string]struct{ native, limit, want media.Size }{
		"no limit":        {media.Size{Width: 1512, Height: 982}, media.Size{}, media.Size{Width: 1512, Height: 982}},
		"never enlarges":  {media.Size{Width: 1280, Height: 720}, media.Size{Width: 1920, Height: 1080}, media.Size{Width: 1280, Height: 720}},
		"height binds":    {media.Size{Width: 3024, Height: 1964}, media.Size{Width: 1920, Height: 1080}, media.Size{Width: 1662, Height: 1080}},
		"portrait":        {media.Size{Width: 1600, Height: 3464}, media.Size{Width: 3840, Height: 2160}, media.Size{Width: 1600, Height: 3464}},
		"turned limit":    {media.Size{Width: 2160, Height: 3840}, media.Size{Width: 1920, Height: 1080}, media.Size{Width: 1080, Height: 1920}},
		"portrait limit":  {media.Size{Width: 2160, Height: 3840}, media.Size{Width: 720, Height: 1280}, media.Size{Width: 720, Height: 1280}},
		"odd size":        {media.Size{Width: 1367, Height: 769}, media.Size{}, media.Size{Width: 1366, Height: 768}},
		"4K fits":         {media.Size{Width: 3840, Height: 2160}, media.Size{}, media.Size{Width: 3840, Height: 2160}},
		"encoder ceiling": {media.Size{Width: 5120, Height: 2880}, media.Size{}, media.Size{Width: 3840, Height: 2160}},
	}
	for name, test := range cases {
		if got := fit(test.native, test.limit, largestArea); got != test.want {
			t.Errorf("%s: got %v, want %v", name, got, test.want)
		}
	}
}

func TestEncoderAcceptsTheLargestPictures(t *testing.T) {
	for _, native := range []media.Size{{Width: 5120, Height: 2880}, {Width: 3840, Height: 2400}, {Width: 8192, Height: 4096}, {Width: 2160, Height: 5120}} {
		size := fit(native, media.Size{}, largestArea)
		encoder, err := newEncoder(encoderSettings{size: size, fps: 60, kbps: 20000})
		if err != nil {
			t.Fatal(err)
		}
		pool, err := newSurfacePool(size)
		if err != nil {
			t.Fatal(err)
		}
		blank, err := pool.take()
		if err != nil {
			t.Fatal(err)
		}
		unit, err := encoder.encode(blank, true)
		if err != nil || unit.dropped() || !unit.keyframe {
			t.Errorf("%v: dropped %v, error %v", size, unit.dropped(), err)
		}
		blank.release()
		pool.release()
		encoder.close()
	}
}

func TestPicturesAreLabeledSRGB(t *testing.T) {
	const bt709, srgb = 1, 13
	size := media.Size{Width: 1280, Height: 720}
	for _, profile := range []media.Profile{media.ProfileHigh, media.ProfileBaseline} {
		encoder, err := newEncoder(encoderSettings{size: size, fps: 60, kbps: 8000, profile: profile})
		if err != nil {
			t.Fatal(err)
		}
		pool, err := newSurfacePool(size)
		if err != nil {
			t.Fatal(err)
		}
		blank, err := pool.take()
		if err != nil {
			t.Fatal(err)
		}
		unit, err := encoder.encode(blank, true)
		if err != nil || unit.dropped() {
			t.Fatalf("profile %v: dropped %v, error %v", profile, unit.dropped(), err)
		}
		got := parseSequenceParameters(t, decoder.SplitUnits(unit.data)[0]).color
		if want := (colorLabel{primaries: bt709, transfer: srgb, matrix: bt709}); got != want {
			t.Errorf("profile %v: labeled %+v, want %+v", profile, got, want)
		}
		blank.release()
		pool.release()
		encoder.close()
	}
}
