package app

import (
	"cmp"
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/pion/webrtc/v4"

	"github.com/lucideproxy/opendesk/host/internal/autostart"
	"github.com/lucideproxy/opendesk/host/internal/display"
	"github.com/lucideproxy/opendesk/host/internal/pairing"
	"github.com/lucideproxy/opendesk/host/internal/platform"
	"github.com/lucideproxy/opendesk/host/internal/signaling"
	"github.com/lucideproxy/opendesk/host/internal/tray"
)

const (
	commandQueueSize = 16
	storeRetryDelay  = 10 * time.Second
	stopPatience     = 3 * time.Second
)

type Host struct {
	options       Options
	system        platform.Platform
	equipment     equipment
	board         *board
	commands      chan func(context.Context) error
	startingOver  chan struct{}
	accessChanged chan struct{}
	tuneNetwork   func(*webrtc.SettingEngine)

	vault        *pairing.Vault
	server       string
	name         string
	machine      *pairing.Machine
	connection   *connection
	job          *pairingJob
	startAtLogin autostart.Setting
	monitor      *display.Keeper

	started    bool
	outdated   bool
	blocked    bool
	retry      <-chan time.Time
	retryDelay time.Duration
}

func NewHost(options Options, system platform.Platform) *Host {
	h := &Host{
		options: options, system: system, equipment: chooseEquipment(options, system),
		name: options.Name, retryDelay: storeRetryDelay,
		commands: make(chan func(context.Context) error, commandQueueSize), accessChanged: make(chan struct{}, 1),
		startingOver: make(chan struct{}, 1),
	}
	h.monitor = display.NewKeeper(display.Config{Open: h.openMonitor, Log: options.Log, OnProblem: h.showMonitorProblem})
	return h
}

func (h *Host) Run(ctx context.Context) error {
	release, err := h.options.Folder.Lock()
	if err != nil {
		return err
	}
	ctx, quit := context.WithCancel(ctx)
	defer quit()
	screen, err := h.openInterface()
	if err != nil {
		return errors.Join(err, release())
	}
	h.board = &board{show: screen.Update}
	h.board.change(func(v *view) { v.machineName = h.name })
	finished, idle := make(chan error, 1), make(chan struct{})
	go func() {
		defer close(idle)
		err := h.work(ctx)
		if err != nil {
			h.options.Log.Error("the host stopped", "error", err)
			h.board.report(topicStartup, err)
			if h.options.Headless {
				quit()
			}
		}
		finished <- err
	}()
	actions := h.actions(quit)
	actions.Stop = func() {
		quit()
		select {
		case <-idle:
		case <-time.After(stopPatience):
		}
	}
	err = screen.Run(ctx, actions)
	quit()
	return errors.Join(err, <-finished, release())
}

func (h *Host) openInterface() (tray.Tray, error) {
	if h.options.Headless {
		return newConsole(h.options.Output), nil
	}
	opened, err := h.system.Tray()
	if err != nil && h.options.MenuOnly {
		return nil, fmt.Errorf("open the menu: %w", err)
	}
	if err != nil {
		h.options.Log.Warn("there is no tray, printing to the terminal instead", "error", err)
		h.options.Headless = true
		return newConsole(h.options.Output), nil
	}
	return opened, nil
}

func (h *Host) actions(quit func()) tray.Actions {
	command := func(run func(context.Context) error) {
		if !h.queue(run) {
			h.options.Log.Warn("ignored a menu choice because the host is busy")
		}
	}
	always := func(run func()) func(context.Context) error {
		return func(context.Context) error {
			run()
			return nil
		}
	}
	return tray.Actions{
		SetServer:           h.setServer,
		StartOver:           h.askToStartOver,
		Pair:                func() { command(h.pairAgain) },
		Disconnect:          func() { command(always(h.disconnect)) },
		DismissRecoveryCode: func() { command(always(h.dismissRecoveryCode)) },
		RenewRecoveryCode:   func() { command(always(h.renewRecoveryCode)) },
		RemoveAccess:        func(id string) { command(always(func() { h.removeAccess(id) })) },
		DismissNotice:       func() { command(always(h.dismissNotice)) },
		SetStartAtLogin:     func(enabled bool) { command(always(func() { h.setStartAtLogin(enabled) })) },
		SetVirtualMonitor:   func(enabled bool) { command(always(func() { h.setVirtualMonitor(enabled) })) },
		Quit:                quit,
	}
}

func (h *Host) queue(run func(context.Context) error) bool {
	select {
	case h.commands <- run:
		return true
	default:
		return false
	}
}

func (h *Host) work(ctx context.Context) error {
	defer h.keepMonitor()()
	defer h.saveBeforeStopping()
	defer h.disconnectForGood()
	defer h.stopPairing()
	if err := h.startUp(ctx); err != nil && h.options.Headless {
		return err
	}
	for {
		var paired <-chan pairingResult
		if h.job != nil {
			paired = h.job.done
		}
		var ended <-chan error
		if h.connection != nil {
			ended = h.connection.ended
		}
		var err error
		select {
		case <-ctx.Done():
			return nil
		case command := <-h.commands:
			err = h.obey(ctx, command)
		case <-h.startingOver:
			err = h.replaceOtherBuild(ctx)
		case result := <-paired:
			err = h.finishPairing(result)
		case reason := <-ended:
			err = h.signalingStopped(ctx, reason)
		case <-h.retry:
			h.retry = nil
			err = h.tryAgain(ctx)
		case <-h.accessChanged:
			err = h.reviewAccess(ctx)
		}
		if err != nil && ctx.Err() == nil && h.options.Headless {
			return err
		}
	}
}

func (h *Host) start(ctx context.Context) error {
	h.findStartAtLogin()
	secrets, err := h.system.Keystore()
	if err != nil {
		return fmt.Errorf("%w: %w", pairing.ErrKeystore, err)
	}
	h.vault = pairing.NewVault(h.options.Folder, secrets)
	h.findVirtualMonitor()
	machine, err := h.vault.Load()
	if err != nil && !errors.Is(err, pairing.ErrUnpaired) {
		return err
	}
	pending, err := h.vault.PendingServer()
	if err != nil {
		return err
	}
	h.server = cmp.Or(h.options.Server, pending)
	if machine != nil {
		h.server = cmp.Or(h.server, machine.Server)
		if h.server != machine.Server && len(machine.Access.Issuers()) > 0 {
			return ErrOtherServer
		}
	}
	h.board.change(func(v *view) { v.started, v.canStartOver = true, false })
	h.started = true
	h.board.report(topicStartup, nil)
	return h.resume(ctx, machine, pending != "")
}

func (h *Host) resume(ctx context.Context, machine *pairing.Machine, wasPairing bool) error {
	if machine == nil {
		h.showServer()
		return h.startPairing(ctx)
	}
	h.serve(machine)
	if err := h.reviewAccess(ctx); err != nil {
		return err
	}
	if h.job == nil && !h.hasAccess() && (wasPairing || h.server != machine.Server) {
		return h.startPairing(ctx)
	}
	return nil
}

func (h *Host) serve(machine *pairing.Machine) {
	h.disconnectForGood()
	h.machine, h.name = machine, machine.Name
	h.showMachine()
	h.showServer()
	h.connection = h.connect(machine)
	h.options.Log.Info("serving", "machine", machine.ID, "server", machine.Server)
}

func (h *Host) disconnectForGood() {
	if h.connection == nil {
		return
	}
	h.connection.stop()
	h.connection = nil
	h.board.change(func(v *view) { v.online, v.connected, v.viewerName = false, false, "" })
}

func (h *Host) showMachine() {
	h.board.change(func(v *view) {
		v.machineName, v.issuers, v.recoverable = h.name, nil, false
		if h.machine != nil {
			v.issuers = h.machine.Access.Issuers()
			_, v.recoverable = h.machine.Access.Recovery()
		}
	})
}

func (h *Host) reviewAccess(ctx context.Context) error {
	if h.machine == nil {
		return nil
	}
	if err := h.savePendingAccess(); err != nil {
		h.reportAccess(err)
	}
	h.showMachine()
	if h.machine.IsAbandoned() {
		return h.startOver(ctx, nil)
	}
	if h.hasAccess() {
		h.stopPairing()
		h.server = h.machine.Server
		h.showServer()
	}
	return nil
}

func (h *Host) hasAccess() bool { return h.machine != nil && len(h.machine.Access.Issuers()) > 0 }

func (h *Host) signalingStopped(ctx context.Context, reason error) error {
	if !errors.Is(reason, signaling.ErrRemoved) {
		return nil
	}
	h.options.Log.Warn("the server removed this computer")
	return h.startOver(ctx, reason)
}

func (h *Host) startOver(ctx context.Context, reason error) error {
	h.stopPairing()
	h.disconnectForGood()
	h.machine, h.outdated = nil, true
	h.showMachine()
	h.board.change(func(v *view) {
		v.recoveryCode, v.problems[topicSignaling], v.problems[topicAccess] = "", nil, nil
	})
	err := h.startPairing(ctx)
	if err == nil {
		h.board.report(topicSignaling, reason)
	}
	return err
}

func (h *Host) pairAgain(ctx context.Context) error {
	h.stopPairing()
	if h.hasAccess() {
		return nil
	}
	return h.startPairing(ctx)
}

func (h *Host) disconnect() {
	if h.connection != nil {
		h.connection.manager.Disconnect()
	}
}

func (h *Host) removeAccess(id string) {
	if h.connection != nil {
		h.connection.manager.RemoveAccess(id)
	}
}

func (h *Host) dismissRecoveryCode() {
	h.board.change(func(v *view) { v.recoveryCode = "" })
}

func (h *Host) renewRecoveryCode() {
	if h.machine == nil {
		return
	}
	if _, recoverable := h.machine.Access.Recovery(); !recoverable {
		return
	}
	code, err := h.machine.RenewRecoveryCode()
	h.board.change(func(v *view) {
		if err == nil {
			v.recoveryCode = code
		}
	})
	h.reportAccess(err)
}

func (h *Host) dismissNotice() {
	if h.machine == nil {
		return
	}
	if issuer, waiting := unacknowledged(h.machine.Access.Issuers()); waiting {
		h.reportAccess(h.machine.Access.Acknowledge(issuer.Key))
		h.showMachine()
	}
}
