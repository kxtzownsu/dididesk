package app

import (
	"context"
	"errors"
	"time"

	"github.com/coinbaselarper/opendesk/host/internal/pairing"
	"github.com/coinbaselarper/opendesk/host/internal/protocol"
)

type pairingResult struct {
	machine      *pairing.Machine
	recoveryCode string
	err          error
}

type pairingJob struct {
	cancel context.CancelFunc
	done   chan pairingResult
}

func (h *Host) startPairing(ctx context.Context) error {
	if err := h.prepareVault(); err != nil {
		h.board.report(topicPairing, err)
		h.blocked = true
		h.retryLater()
		return err
	}
	h.blocked = false
	if h.server == "" {
		return ErrNoServer
	}
	h.board.change(func(v *view) { v.problems[topicStartup], v.problems[topicPairing] = nil, nil })
	ctx, cancel := context.WithCancel(ctx)
	job := &pairingJob{cancel: cancel, done: make(chan pairingResult, 1)}
	pairer := &pairing.Pairer{
		Vault: h.vault, Server: h.server, Name: h.name, Platform: protocol.Platform(h.system.Name()), Log: h.options.Log,
		OnCode: h.showPairingCode, OnProblem: h.showPairingProblem,
	}
	go func() {
		machine, recoveryCode, err := pairer.Run(ctx)
		job.done <- pairingResult{machine: machine, recoveryCode: recoveryCode, err: err}
	}()
	h.job = job
	return nil
}

func (h *Host) prepareVault() error {
	if h.outdated {
		if err := h.vault.Forget(); err != nil {
			return err
		}
		h.outdated = false
	}
	if h.server == "" {
		return nil
	}
	return h.vault.SetPendingServer(h.server)
}

func (h *Host) stopPairing() {
	h.blocked = false
	if h.job == nil {
		return
	}
	h.job.cancel()
	result := <-h.job.done
	h.job = nil
	h.board.change(func(v *view) { v.pairingCode = "" })
	if result.machine != nil {
		h.adopt(result)
	}
}

func (h *Host) finishPairing(result pairingResult) error {
	h.job.cancel()
	h.job = nil
	h.board.change(func(v *view) { v.pairingCode, v.problems[topicPairing] = "", result.err })
	if result.err != nil {
		if errors.Is(result.err, pairing.ErrKeystore) || errors.Is(result.err, pairing.ErrUnsaved) {
			h.blocked = true
			h.retryLater()
		}
		return result.err
	}
	h.adopt(result)
	return nil
}

func (h *Host) adopt(result pairingResult) {
	h.outdated = false
	h.serve(result.machine)
	h.board.change(func(v *view) { v.recoveryCode, v.problems[topicPairing] = result.recoveryCode, nil })
	h.enableStartAtLoginOnce()
}

func (h *Host) showPairingCode(code string, _ time.Time) {
	h.board.change(func(v *view) {
		v.pairingCode = code
		if !errors.Is(v.problems[topicPairing], pairing.ErrBadProof) {
			v.problems[topicPairing] = nil
		}
	})
}

func (h *Host) showPairingProblem(err error) {
	h.board.change(func(v *view) { v.pairingCode, v.problems[topicPairing] = "", err })
}
