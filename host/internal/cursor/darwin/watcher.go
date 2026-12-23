//go:build darwin

package darwin

import (
	"context"
	"fmt"
	"time"

	"github.com/lucideproxy/opendesk/host/internal/cursor"
	displaydarwin "github.com/lucideproxy/opendesk/host/internal/display/darwin"
)

const (
	readInterval         = time.Second / 60
	failuresUntilStopped = 10
)

type Watcher struct{ system system }

var _ cursor.Watcher = (*Watcher)(nil)

func New(shared *displaydarwin.Shared) *Watcher { return &Watcher{system: macSystem(shared)} }

func (w *Watcher) Watch(ctx context.Context, changed func(cursor.State)) error {
	reads := time.NewTicker(readInterval)
	defer reads.Stop()
	tracked := newTracker(w.system)
	var last cursor.State
	delivered := false
	failures := 0
	for ctx.Err() == nil {
		state, err := tracked.read()
		if err != nil {
			failures++
			if failures == failuresUntilStopped {
				return fmt.Errorf("%w: %w", cursor.ErrUnavailable, err)
			}
		} else {
			failures = 0
			if !delivered || state != last {
				changed(state)
				last, delivered = state, true
			}
		}
		select {
		case <-ctx.Done():
		case <-reads.C:
		}
	}
	return nil
}
