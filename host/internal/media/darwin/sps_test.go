//go:build darwin

package darwin

import (
	"bytes"
	"testing"

	"github.com/coinbaselarper/opendesk/host/internal/media"
)

const (
	profileBaseline = 66
	profileHigh     = 100
)

type sequenceParameters struct {
	profile     int
	constraints int
	size        media.Size
	color       colorLabel
}

type colorLabel struct{ fullRange, primaries, transfer, matrix int }

type bitReader struct {
	t        *testing.T
	data     []byte
	position int
}

func (r *bitReader) bits(count int) int {
	r.t.Helper()
	value := 0
	for range count {
		if r.position >= len(r.data)*8 {
			r.t.Fatal("sequence parameter set ended early")
		}
		value = value<<1 | int(r.data[r.position/8]>>(7-r.position%8)&1)
		r.position++
	}
	return value
}

func (r *bitReader) golomb() int {
	r.t.Helper()
	zeros := 0
	for r.bits(1) == 0 {
		zeros++
	}
	return 1<<zeros - 1 + r.bits(zeros)
}

func parseSequenceParameters(t *testing.T, unit []byte) sequenceParameters {
	t.Helper()
	payload := bytes.ReplaceAll(unit[1:], []byte{0, 0, 3}, []byte{0, 0})
	reader := &bitReader{t: t, data: payload}
	parsed := sequenceParameters{profile: reader.bits(8), constraints: reader.bits(8)}
	reader.bits(8)
	reader.golomb()
	if parsed.profile == profileHigh {
		if format := reader.golomb(); format != 1 {
			t.Fatalf("chroma format is %d, want 4:2:0", format)
		}
		reader.golomb()
		reader.golomb()
		reader.bits(1)
		if reader.bits(1) != 0 {
			t.Fatal("unexpected scaling matrix")
		}
	}
	reader.golomb()
	switch reader.golomb() {
	case 0:
		reader.golomb()
	case 1:
		t.Fatal("unexpected picture order count type")
	}
	reader.golomb()
	reader.bits(1)
	width := (reader.golomb() + 1) * 16
	height := (reader.golomb() + 1) * 16
	if reader.bits(1) != 1 {
		t.Fatal("unexpected interlaced stream")
	}
	reader.bits(1)
	if reader.bits(1) == 1 {
		left, right, top, bottom := reader.golomb(), reader.golomb(), reader.golomb(), reader.golomb()
		width -= 2 * (left + right)
		height -= 2 * (top + bottom)
	}
	parsed.size = media.Size{Width: width, Height: height}
	if reader.bits(1) == 1 {
		parsed.color = parseColorLabel(reader)
	}
	return parsed
}

func parseColorLabel(reader *bitReader) colorLabel {
	const extendedAspectRatio = 255
	if reader.bits(1) == 1 && reader.bits(8) == extendedAspectRatio {
		reader.bits(32)
	}
	if reader.bits(1) == 1 {
		reader.bits(1)
	}
	if reader.bits(1) == 0 {
		return colorLabel{}
	}
	reader.bits(3)
	label := colorLabel{fullRange: reader.bits(1)}
	if reader.bits(1) == 1 {
		label.primaries, label.transfer, label.matrix = reader.bits(8), reader.bits(8), reader.bits(8)
	}
	return label
}
