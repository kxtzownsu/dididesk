//go:build darwin

package decoder

/*
#cgo CFLAGS: -mmacosx-version-min=13.0 -fobjc-arc -Wall
#cgo LDFLAGS: -framework Foundation -framework CoreMedia -framework CoreVideo -framework VideoToolbox
#include <stdlib.h>
#include "decode.h"
*/
import "C"

import (
	"encoding/binary"
	"errors"
	"fmt"
	"unsafe"
)

const (
	unitTypeMask         = 0x1f
	sequenceParameterSet = 7
	pictureParameterSet  = 8
)

type Picture struct {
	Width  int
	Height int
	Luma   []byte
}

type Decoder struct {
	native *C.od_decoder
}

func New() *Decoder {
	return &Decoder{native: (*C.od_decoder)(C.calloc(1, C.sizeof_od_decoder))}
}

func (d *Decoder) Decode(accessUnit []byte) (Picture, error) {
	var sequence, picture, slices []byte
	for _, unit := range SplitUnits(accessUnit) {
		switch unit[0] & unitTypeMask {
		case sequenceParameterSet:
			sequence = unit
		case pictureParameterSet:
			picture = unit
		default:
			slices = binary.BigEndian.AppendUint32(slices, uint32(len(unit)))
			slices = append(slices, unit...)
		}
	}
	if len(slices) == 0 {
		return Picture{}, errors.New("access unit has no picture data")
	}
	if err := d.configure(sequence, picture); err != nil {
		return Picture{}, err
	}
	return d.decodeSlices(slices)
}

func (d *Decoder) configure(sequence, picture []byte) error {
	if sequence == nil || picture == nil {
		if d.native.session == 0 {
			return errors.New("the first access unit has no parameter sets")
		}
		return nil
	}
	status := C.od_decoder_configure(d.native,
		(*C.uint8_t)(&sequence[0]), C.size_t(len(sequence)), (*C.uint8_t)(&picture[0]), C.size_t(len(picture)))
	return decoderError("configure decoder", status)
}

func (d *Decoder) decodeSlices(slices []byte) (Picture, error) {
	var width, height C.int
	status := C.od_decoder_decode(d.native, (*C.uint8_t)(&slices[0]), C.size_t(len(slices)), &width, &height)
	if err := decoderError("decode picture", status); err != nil {
		return Picture{}, err
	}
	decoded := Picture{Width: int(width), Height: int(height), Luma: make([]byte, int(width)*int(height))}
	status = C.od_decoder_copy_luma(d.native, (*C.uint8_t)(&decoded.Luma[0]))
	return decoded, decoderError("copy decoded picture", status)
}

func (d *Decoder) Close() {
	C.od_decoder_reset(d.native)
	C.free(unsafe.Pointer(d.native))
}

func decoderError(action string, status C.OSStatus) error {
	if status == 0 {
		return nil
	}
	return fmt.Errorf("%s: VideoToolbox status %d", action, int(status))
}
