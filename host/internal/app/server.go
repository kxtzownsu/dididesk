package app

import (
	"context"

	"github.com/coinbaselarper/opendesk/host/internal/config"
)

func (h *Host) setServer(address string) error {
	server, err := config.ParseTypedServer(address)
	if err != nil {
		return err
	}
	if err := h.board.canChangeServer(); err != nil {
		return err
	}
	if !h.queue(func(ctx context.Context) error { return h.changeServer(ctx, server) }) {
		return ErrBusy
	}
	return nil
}

func (h *Host) changeServer(ctx context.Context, server string) error {
	h.stopPairing()
	if h.hasAccess() {
		h.options.Log.Warn("kept the server because someone got access in the meantime")
		return nil
	}
	h.server = server
	h.showServer()
	return h.startPairing(ctx)
}

func (h *Host) showServer() {
	h.board.change(func(v *view) { v.server = h.server })
}
