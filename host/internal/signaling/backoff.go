package signaling

import (
	"math/rand/v2"
	"time"
)

type Backoff struct {
	Base     time.Duration
	Limit    time.Duration
	failures int
}

func (b *Backoff) Reset() { b.failures = 0 }

func (b *Backoff) Next() time.Duration {
	delay := b.Limit
	if b.failures < 16 {
		delay = min(b.Limit, b.Base<<b.failures)
	}
	b.failures++
	return jitter(delay)
}

func jitter(delay time.Duration) time.Duration {
	return delay/2 + rand.N(delay/2+1)
}
