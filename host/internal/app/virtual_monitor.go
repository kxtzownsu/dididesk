package app

import (
	"context"
	"errors"
	"time"

	"github.com/lucideproxy/opendesk/host/internal/display"
)

const monitorRemovalPatience = 2 * time.Second

func (h *Host) keepMonitor() (stop func()) {
	ctx, cancel := context.WithCancel(context.Background())
	removed := make(chan struct{})
	go func() {
		defer close(removed)
		h.monitor.Run(ctx)
	}()
	return func() {
		cancel()
		select {
		case <-removed:
		case <-time.After(monitorRemovalPatience):
			h.options.Log.Warn("not waiting for the virtual monitor to be removed")
		}
	}
}

func (h *Host) openMonitor(size display.Size) (display.Monitor, error) {
	open, err := h.equipment.findMonitor()
	if err != nil {
		return nil, err
	}
	return open(size)
}

func (h *Host) findVirtualMonitor() {
	if _, err := h.equipment.findMonitor(); errors.Is(err, errors.ErrUnsupported) {
		return
	}
	enabled, err := h.vault.VirtualMonitor()
	h.useVirtualMonitor(enabled, err)
}

func (h *Host) setVirtualMonitor(enabled bool) {
	if _, err := h.equipment.findMonitor(); !errors.Is(err, errors.ErrUnsupported) {
		h.useVirtualMonitor(enabled, h.vault.SetVirtualMonitor(enabled))
	}
}

func (h *Host) useVirtualMonitor(enabled bool, storageFailure error) {
	h.monitor.SetEnabled(enabled)
	h.board.change(func(v *view) {
		v.canUseVirtualMonitor, v.virtualMonitor, v.problems[topicSettings] = true, enabled, storageFailure
	})
}

func (h *Host) showMonitorProblem(err error) { h.board.report(topicVirtualMonitor, err) }
