package pattern

import (
	"testing"
	"time"

	"github.com/coinbaselarper/opendesk/host/internal/media"
	"github.com/coinbaselarper/opendesk/host/internal/timing"
)

func TestPaintDrawsReadableTimingCells(t *testing.T) {
	size := media.Size{Width: 1280, Height: 720}
	stride := size.Width*bytesPerPixel + 64
	pixels := make([]byte, stride*size.Height)
	now := time.UnixMilli(1_800_000_000_123)
	New(size).Paint(pixels, stride, 77, now)
	cell := timing.CellSize(size.Width)
	for index, bit := range timing.Encode(77, now) {
		offset := (cell/2)*stride + (index*cell+cell/2)*bytesPerPixel
		if (pixels[offset] > 127) != bit {
			t.Fatalf("cell %d is wrong", index)
		}
	}
}

func BenchmarkPaint(b *testing.B) {
	size := media.Size{Width: 1920, Height: 1080}
	painter := New(size)
	pixels := make([]byte, size.Width*size.Height*bytesPerPixel)
	for b.Loop() {
		painter.Paint(pixels, size.Width*bytesPerPixel, 1, time.Now())
	}
}
