//go:build darwin

package darwin

import "time"

const (
	retryDelay     = 250 * time.Millisecond
	recoveryWindow = 10 * time.Second
)

type recovery struct {
	brokenSince time.Time
}

func (r *recovery) exhausted() bool {
	if r.brokenSince.IsZero() {
		r.brokenSince = time.Now()
	}
	return time.Since(r.brokenSince) >= recoveryWindow
}

func (r *recovery) succeeded() { r.brokenSince = time.Time{} }
