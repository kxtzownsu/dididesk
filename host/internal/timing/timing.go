package timing

import (
	"encoding/binary"
	"time"
)

const Cells = 72

func CellSize(width int) int { return width / 80 }

func Encode(frame uint32, capturedAt time.Time) [Cells]bool {
	var bytes [9]byte
	binary.LittleEndian.PutUint32(bytes[0:], frame)
	binary.LittleEndian.PutUint32(bytes[4:], uint32(capturedAt.UnixMilli()))
	for _, value := range bytes[:8] {
		bytes[8] ^= value
	}
	var bits [Cells]bool
	for index := range bits {
		bits[index] = bytes[index>>3]>>(index&7)&1 == 1
	}
	return bits
}
