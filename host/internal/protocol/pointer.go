package protocol

import (
	"encoding/binary"
	"errors"
)

const (
	pointerAbsolute = 1
	pointerRelative = 2
	absoluteLength  = 9
	relativeLength  = 13
)

var ErrPointerPacket = errors.New("malformed pointer packet")

type PointerPacket interface{ Order() uint32 }

type AbsolutePointer struct {
	Sequence uint32
	Position
}

type RelativePointer struct {
	Sequence uint32
	TotalX   int32
	TotalY   int32
}

func (p AbsolutePointer) Order() uint32 { return p.Sequence }

func (p RelativePointer) Order() uint32 { return p.Sequence }

func (p AbsolutePointer) Encode() []byte {
	data := binary.LittleEndian.AppendUint32([]byte{pointerAbsolute}, p.Sequence)
	data = binary.LittleEndian.AppendUint16(data, p.X)
	return binary.LittleEndian.AppendUint16(data, p.Y)
}

func (p RelativePointer) Encode() []byte {
	data := binary.LittleEndian.AppendUint32([]byte{pointerRelative}, p.Sequence)
	data = binary.LittleEndian.AppendUint32(data, uint32(p.TotalX))
	return binary.LittleEndian.AppendUint32(data, uint32(p.TotalY))
}

func DecodePointer(data []byte) (PointerPacket, error) {
	switch {
	case len(data) == absoluteLength && data[0] == pointerAbsolute:
		return AbsolutePointer{
			Sequence: binary.LittleEndian.Uint32(data[1:]),
			Position: Position{X: binary.LittleEndian.Uint16(data[5:]), Y: binary.LittleEndian.Uint16(data[7:])},
		}, nil
	case len(data) == relativeLength && data[0] == pointerRelative:
		return RelativePointer{
			Sequence: binary.LittleEndian.Uint32(data[1:]),
			TotalX:   int32(binary.LittleEndian.Uint32(data[5:])),
			TotalY:   int32(binary.LittleEndian.Uint32(data[9:])),
		}, nil
	default:
		return nil, ErrPointerPacket
	}
}

func IsNewer(sequence, last uint32) bool { return int32(sequence-last) > 0 }
