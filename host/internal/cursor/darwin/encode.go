//go:build darwin

package darwin

import (
	"bytes"
	"encoding/base64"
	"fmt"
	"image"
	"image/png"
	"math"

	"github.com/coinbaselarper/opendesk/host/internal/cursor"
)

const (
	maxPoints      = 512
	maxBase64Chars = 49152
	shrinkMargin   = 0.95
)

func encode(l *look) (*cursor.Shape, error) {
	picture, err := encodeWithinLimit(l.pixels)
	if err != nil {
		return nil, err
	}
	fit := min(1, maxPoints/max(l.width, l.height))
	width, height := l.width*fit, l.height*fit
	return &cursor.Shape{
		PNG:      picture,
		Width:    width,
		Height:   height,
		HotspotX: min(max(l.hotspot.x*fit, 0), width),
		HotspotY: min(max(l.hotspot.y*fit, 0), height),
	}, nil
}

func encodeWithinLimit(original bitmap) ([]byte, error) {
	pixels, scale := original, 1.0
	for {
		encoded, err := encodePNG(pixels)
		if err != nil {
			return nil, err
		}
		size := base64.StdEncoding.EncodedLen(len(encoded))
		if size <= maxBase64Chars {
			return encoded, nil
		}
		scale *= shrinkMargin * math.Sqrt(maxBase64Chars/float64(size))
		pixels, err = scalePixels(original, scaledSide(original.width, scale), scaledSide(original.height, scale))
		if err != nil {
			return nil, err
		}
	}
}

func scaledSide(side int, scale float64) int { return max(1, int(float64(side)*scale)) }

func encodePNG(pixels bitmap) ([]byte, error) {
	var encoded bytes.Buffer
	err := png.Encode(&encoded, &image.RGBA{
		Pix:    pixels.data,
		Stride: pixels.width * bytesPerPixel,
		Rect:   image.Rect(0, 0, pixels.width, pixels.height),
	})
	if err != nil {
		return nil, fmt.Errorf("encode cursor: %w", err)
	}
	return encoded.Bytes(), nil
}
