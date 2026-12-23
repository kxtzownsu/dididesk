//go:build darwin

package darwin

import (
	"errors"
	"fmt"
	"math"
)

func (i *Injector) Wheel(dx, dy float64) error {
	i.mu.Lock()
	defer i.mu.Unlock()
	if err := i.ready(); err != nil {
		return err
	}
	if math.IsNaN(dx) || math.IsNaN(dy) || math.IsInf(dx, 0) || math.IsInf(dy, 0) {
		return errors.New("wheel: delta is not finite")
	}
	horizontal := takeWholePixels(&i.scrollRemainderX, -dx)
	vertical := takeWholePixels(&i.scrollRemainderY, -dy)
	if horizontal == 0 && vertical == 0 {
		return nil
	}
	at, err := i.pointerOnScreen()
	if err != nil {
		return fmt.Errorf("wheel: %w", err)
	}
	event, err := i.source.scroll(at, vertical, horizontal, i.flags())
	if err := i.post(event, err); err != nil {
		return fmt.Errorf("wheel: %w", err)
	}
	return nil
}

func takeWholePixels(remainder *float64, delta float64) int32 {
	whole, fraction := math.Modf(*remainder + delta)
	*remainder = fraction
	return int32(min(max(whole, math.MinInt32), math.MaxInt32))
}
