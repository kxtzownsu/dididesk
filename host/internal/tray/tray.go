package tray

import (
	"context"
	"time"
)

type Status int

const (
	StatusUnpaired Status = iota
	StatusOffline
	StatusReady
	StatusConnected
)

type Access struct {
	ID          string
	Name        string
	Fingerprint string
	AddedAt     time.Time
}

type State struct {
	Status       Status
	MachineName  string
	ViewerName   string
	PairingCode  string
	RecoveryCode string
	Notice       string
	Problem      string

	Server          string
	NeedsServer     bool
	CanChangeServer bool
	CanStartOver    bool

	Access               []Access
	CanRenewRecoveryCode bool

	CanStartAtLogin bool
	StartAtLogin    bool

	CanUseVirtualMonitor bool
	VirtualMonitor       bool
}

type Actions struct {
	SetServer           func(address string) error
	StartOver           func()
	Pair                func()
	Disconnect          func()
	DismissRecoveryCode func()
	RenewRecoveryCode   func()
	RemoveAccess        func(id string)
	DismissNotice       func()
	SetStartAtLogin     func(enabled bool)
	SetVirtualMonitor   func(enabled bool)
	Quit                func()
	Stop                func()
}

type Tray interface {
	Run(ctx context.Context, actions Actions) error
	Update(state State)
}
