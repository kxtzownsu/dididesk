package quietlog

import (
	"context"
	"log/slog"
	"sync"
	"time"
)

const (
	window       = time.Minute
	maxPerWindow = 10
)

type burst struct {
	since   time.Time
	written int
	skipped int
}

type tally struct {
	lock   sync.Mutex
	bursts map[string]*burst
}

type Handler struct {
	slog.Handler
	tally *tally
}

func New(next slog.Handler) *Handler {
	return &Handler{Handler: next, tally: &tally{bursts: map[string]*burst{}}}
}

func (h *Handler) Handle(ctx context.Context, record slog.Record) error {
	if record.Level >= slog.LevelInfo {
		skipped, allowed := h.tally.allow(record.Message, record.Time)
		if !allowed {
			return nil
		}
		if skipped > 0 {
			record.AddAttrs(slog.Int("skippedBefore", skipped))
		}
	}
	return h.Handler.Handle(ctx, record)
}

func (h *Handler) WithAttrs(attrs []slog.Attr) slog.Handler {
	return &Handler{Handler: h.Handler.WithAttrs(attrs), tally: h.tally}
}

func (h *Handler) WithGroup(name string) slog.Handler {
	return &Handler{Handler: h.Handler.WithGroup(name), tally: h.tally}
}

func (t *tally) allow(message string, now time.Time) (skipped int, allowed bool) {
	t.lock.Lock()
	defer t.lock.Unlock()
	current, known := t.bursts[message]
	if !known || now.Sub(current.since) >= window {
		if known {
			skipped = current.skipped
		}
		current = &burst{since: now}
		t.bursts[message] = current
	}
	if current.written >= maxPerWindow {
		current.skipped++
		return 0, false
	}
	current.written++
	return skipped, true
}
