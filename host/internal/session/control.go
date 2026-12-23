package session

import (
	"errors"
	"sync"
	"time"

	"github.com/pion/webrtc/v4"

	"github.com/coinbaselarper/opendesk/host/internal/protocol"
)

const (
	maxControlBacklog  = 16
	maxControlBuffered = 256 << 10
	drainTimeout       = 200 * time.Millisecond
	drainInterval      = 5 * time.Millisecond
)

var errControlBacklog = errors.New("the control channel can't keep up")

type controlChannel struct {
	channel *webrtc.DataChannel
	lock    sync.Mutex
	open    bool
	backlog []string
}

func newControlChannel(channel *webrtc.DataChannel) *controlChannel {
	return &controlChannel{channel: channel}
}

func (c *controlChannel) send(message protocol.Message) error {
	data, err := protocol.Encode(message)
	if err != nil {
		return err
	}
	c.lock.Lock()
	defer c.lock.Unlock()
	if !c.open {
		if len(c.backlog) >= maxControlBacklog {
			return errControlBacklog
		}
		c.backlog = append(c.backlog, string(data))
		return nil
	}
	if c.channel.BufferedAmount() > maxControlBuffered {
		return errControlBacklog
	}
	return c.channel.SendText(string(data))
}

func (c *controlChannel) opened() error {
	c.lock.Lock()
	defer c.lock.Unlock()
	c.open = true
	for _, text := range c.backlog {
		if err := c.channel.SendText(text); err != nil {
			return err
		}
	}
	c.backlog = nil
	return nil
}

func (c *controlChannel) drain() {
	deadline := time.Now().Add(drainTimeout)
	for !c.flushed() && time.Now().Before(deadline) {
		time.Sleep(drainInterval)
	}
}

func (c *controlChannel) flushed() bool {
	c.lock.Lock()
	defer c.lock.Unlock()
	return len(c.backlog) == 0 && c.channel.BufferedAmount() == 0
}
