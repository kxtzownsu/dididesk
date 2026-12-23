//go:build darwin

package darwin

import (
	"bytes"
	"crypto/sha256"
	"encoding/binary"
	"math"
)

const (
	bytesPerPixel = 4
	maxPixelSide  = 2 * maxPoints
)

type bitmap struct {
	data          []byte
	width, height int
}

func newBitmap(width, height int) bitmap {
	return bitmap{data: make([]byte, width*height*bytesPerPixel), width: width, height: height}
}

func (b *bitmap) resize(width, height int) {
	b.data, b.width, b.height = b.data[:width*height*bytesPerPixel], width, height
}

type look struct {
	width, height float64
	hotspot       point
	pixels        bitmap
}

func newLook() *look { return &look{pixels: newBitmap(maxPixelSide, maxPixelSide)} }

func (l *look) buffer() []byte { return l.pixels.data[:cap(l.pixels.data)] }

func (l *look) equal(other *look) bool {
	return l.width == other.width && l.height == other.height && l.hotspot == other.hotspot &&
		l.pixels.width == other.pixels.width && l.pixels.height == other.pixels.height &&
		bytes.Equal(l.pixels.data, other.pixels.data)
}

type fingerprint [sha256.Size]byte

func (l *look) fingerprint() fingerprint {
	var header []byte
	for _, length := range []float64{l.width, l.height, l.hotspot.x, l.hotspot.y} {
		header = binary.BigEndian.AppendUint64(header, math.Float64bits(length))
	}
	header = binary.BigEndian.AppendUint32(header, uint32(l.pixels.width))
	header = binary.BigEndian.AppendUint32(header, uint32(l.pixels.height))
	digest := sha256.New()
	digest.Write(header)
	digest.Write(l.pixels.data)
	return fingerprint(digest.Sum(nil))
}
