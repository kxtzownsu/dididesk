//go:build darwin

package darwin

import (
	"encoding/binary"
	"errors"
)

const startCodeLength = 4

var errMalformedUnits = errors.New("encoder returned malformed NAL unit lengths")

func replaceLengthsWithStartCodes(units []byte) error {
	for len(units) > 0 {
		if len(units) < startCodeLength {
			return errMalformedUnits
		}
		length := uint64(binary.BigEndian.Uint32(units))
		if length == 0 || length > uint64(len(units)-startCodeLength) {
			return errMalformedUnits
		}
		binary.BigEndian.PutUint32(units, 1)
		units = units[startCodeLength+length:]
	}
	return nil
}
