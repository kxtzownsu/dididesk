package pattern

import (
	"time"

	"github.com/coinbaselarper/opendesk/host/internal/media"
	"github.com/coinbaselarper/opendesk/host/internal/timing"
)

const bytesPerPixel = 4

type Painter struct {
	size       media.Size
	background []byte
}

func New(size media.Size) *Painter {
	painter := &Painter{size: size, background: make([]byte, size.Width*size.Height*bytesPerPixel)}
	for y := range size.Height {
		for x := range size.Width {
			offset := (y*size.Width + x) * bytesPerPixel
			painter.background[offset] = byte(96 + 96*x/size.Width)
			painter.background[offset+1] = byte(48 + 96*y/size.Height)
			painter.background[offset+2] = 64
			painter.background[offset+3] = 255
		}
	}
	return painter
}

func (p *Painter) Size() media.Size { return p.size }

func (p *Painter) Paint(pixels []byte, stride int, frame uint32, capturedAt time.Time) {
	row := p.size.Width * bytesPerPixel
	for y := range p.size.Height {
		copy(pixels[y*stride:y*stride+row], p.background[y*row:(y+1)*row])
	}
	p.paintBall(pixels, stride, frame)
	cell := timing.CellSize(p.size.Width)
	for index, bit := range timing.Encode(frame, capturedAt) {
		shade := byte(0)
		if bit {
			shade = 255
		}
		p.fill(pixels, stride, index*cell, 0, cell, cell, shade)
	}
}

func (p *Painter) paintBall(pixels []byte, stride int, frame uint32) {
	side := p.size.Height / 6
	travel := p.size.Width - side
	position := int(frame) * 8 % (2 * travel)
	if position > travel {
		position = 2*travel - position
	}
	p.fill(pixels, stride, position, (p.size.Height-side)/2, side, side, 240)
}

func (p *Painter) fill(pixels []byte, stride, left, top, width, height int, shade byte) {
	for y := top; y < min(top+height, p.size.Height); y++ {
		for x := left; x < min(left+width, p.size.Width); x++ {
			offset := y*stride + x*bytesPerPixel
			pixels[offset] = shade
			pixels[offset+1] = shade
			pixels[offset+2] = shade
			pixels[offset+3] = 255
		}
	}
}
