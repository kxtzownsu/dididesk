//go:build darwin

package darwin

import (
	"errors"
	"fmt"

	"github.com/coinbaselarper/opendesk/host/internal/autostart"
)

var ErrRequiresApproval = errors.New(
	"start at login needs your approval in System Settings, under General > Login Items")

type service interface {
	status() status
	register() error
	unregister() error
}

type Setting struct{ service service }

var _ autostart.Setting = (*Setting)(nil)

func New() (*Setting, error) {
	if !inAppBundle() {
		return nil, fmt.Errorf("start at login needs OpenDesk.app: %w", errors.ErrUnsupported)
	}
	return &Setting{service: mainApp{}}, nil
}

func (s *Setting) Enabled() (bool, error) {
	switch s.service.status() {
	case statusEnabled:
		return true, nil
	case statusRequiresApproval:
		return false, ErrRequiresApproval
	default:
		return false, nil
	}
}

func (s *Setting) SetEnabled(enabled bool) error {
	if enabled {
		return s.enable()
	}
	return s.disable()
}

func (s *Setting) enable() error {
	switch s.service.status() {
	case statusEnabled:
		return nil
	case statusRequiresApproval:
		return ErrRequiresApproval
	}
	err := s.service.register()
	if s.service.status() == statusRequiresApproval {
		return ErrRequiresApproval
	}
	if err != nil {
		return fmt.Errorf("turn on start at login: %w", err)
	}
	return nil
}

func (s *Setting) disable() error {
	switch s.service.status() {
	case statusNotRegistered, statusNotFound:
		return nil
	}
	if err := s.service.unregister(); err != nil {
		return fmt.Errorf("turn off start at login: %w", err)
	}
	return nil
}
