//go:build darwin

package decoder

import "bytes"

var startCode = []byte{0, 0, 0, 1}

func SplitUnits(accessUnit []byte) [][]byte {
	var units [][]byte
	for part := range bytes.SplitSeq(accessUnit, startCode) {
		if len(part) > 0 {
			units = append(units, part)
		}
	}
	return units
}
