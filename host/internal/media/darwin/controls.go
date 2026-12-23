//go:build darwin

package darwin

import "sync"

type rate struct {
	kbps int
	fps  int
}

type controls struct {
	mutex    sync.Mutex
	rate     rate
	keyframe bool
	changed  chan struct{}
}

func newControls(initial rate) *controls {
	return &controls{rate: initial, changed: make(chan struct{}, 1)}
}

func (c *controls) requestKeyframe() { c.update(func() { c.keyframe = true }) }

func (c *controls) setBitrate(kbps int) { c.update(func() { c.rate.kbps = max(1, kbps) }) }

func (c *controls) setFrameRate(fps int) { c.update(func() { c.rate.fps = max(1, fps) }) }

func (c *controls) update(change func()) {
	c.mutex.Lock()
	change()
	c.mutex.Unlock()
	select {
	case c.changed <- struct{}{}:
	default:
	}
}

func (c *controls) take() (rate, bool) {
	c.mutex.Lock()
	defer c.mutex.Unlock()
	keyframe := c.keyframe
	c.keyframe = false
	return c.rate, keyframe
}
