package session

import (
	"context"
	"time"
)

const keyframeInterval = 300 * time.Millisecond

type keyframeRequests struct {
	wanted   chan struct{}
	interval time.Duration
}

func newKeyframeRequests() *keyframeRequests {
	return &keyframeRequests{wanted: make(chan struct{}, 1), interval: keyframeInterval}
}

func (k *keyframeRequests) ask() {
	select {
	case k.wanted <- struct{}{}:
	default:
	}
}

func (k *keyframeRequests) satisfied() {
	select {
	case <-k.wanted:
	default:
	}
}

func (k *keyframeRequests) run(ctx context.Context, request func()) {
	for {
		select {
		case <-ctx.Done():
			return
		case <-k.wanted:
			request()
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(k.interval):
		}
	}
}
