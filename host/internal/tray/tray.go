package tray

import "context"

type Status int

const (
	StatusUnpaired Status = iota
	StatusOffline
	StatusReady
	StatusConnected
)

type State struct {
	Status       Status
	MachineName  string
	ViewerName   string
	PairingCode  string
	RecoveryCode string
	Problem      string

	CanStartAtLogin bool
	StartAtLogin    bool
}

type Actions struct {
	Pair                func()
	Disconnect          func()
	DismissRecoveryCode func()
	SetStartAtLogin     func(enabled bool)
	Quit                func()
}

type Tray interface {
	Run(ctx context.Context, actions Actions) error
	Update(state State)
}
