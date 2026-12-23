package autostart

import "errors"

var ErrRequiresApproval = errors.New("start at login is waiting for approval in system settings")

type Setting interface {
	Enabled() (bool, error)
	SetEnabled(enabled bool) error
}
