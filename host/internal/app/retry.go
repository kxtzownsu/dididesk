package app

import (
	"context"
	"errors"
	"time"

	"github.com/coinbaselarper/opendesk/host/internal/pairing"
)

func (h *Host) startUp(ctx context.Context) error {
	err := h.start(ctx)
	if err == nil || h.started {
		return err
	}
	if h.options.Headless {
		return err
	}
	h.options.Log.Error("could not start", "error", err)
	if errors.Is(err, pairing.ErrDamaged) {
		h.started = true
		h.board.change(func(v *view) { v.started = true })
	}
	h.board.report(topicStartup, err)
	if errors.Is(err, pairing.ErrKeystore) {
		h.retryLater()
	}
	return err
}

func (h *Host) obey(ctx context.Context, command func(context.Context) error) error {
	if !h.started {
		if err := h.startUp(ctx); !h.started {
			return err
		}
	}
	return command(ctx)
}

func (h *Host) retryLater() {
	if h.retry == nil {
		h.retry = time.After(h.retryDelay)
	}
}

func (h *Host) tryAgain(ctx context.Context) error {
	if !h.started {
		return h.startUp(ctx)
	}
	h.reportAccess(nil)
	if h.blocked {
		return h.pairAgain(ctx)
	}
	return nil
}

func (h *Host) reportAccess(err error) {
	unsaved := h.savePendingAccess()
	if unsaved != nil {
		h.retryLater()
	}
	if err == nil {
		err = unsaved
	}
	h.board.report(topicAccess, err)
}

func (h *Host) saveBeforeStopping() {
	err := h.savePendingAccess()
	if h.outdated {
		err = errors.Join(err, h.vault.Forget())
	}
	if err != nil {
		h.options.Log.Error("could not save who lost access", "error", err)
	}
}

func (h *Host) savePendingAccess() error {
	if h.machine == nil {
		return nil
	}
	return h.machine.Access.SavePending()
}
