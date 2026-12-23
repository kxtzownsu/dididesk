package platform

import (
	"github.com/lucideproxy/opendesk/host/internal/input"
	inputdarwin "github.com/lucideproxy/opendesk/host/internal/input/darwin"
	"github.com/lucideproxy/opendesk/host/internal/keystore"
	keystoredarwin "github.com/lucideproxy/opendesk/host/internal/keystore/darwin"
	"github.com/lucideproxy/opendesk/host/internal/tray"
	traydarwin "github.com/lucideproxy/opendesk/host/internal/tray/darwin"
)

func (n native) Injector() (input.Injector, error) {
	injector, err := inputdarwin.New(n.shared)
	if err != nil {
		return nil, err
	}
	return injector, nil
}

func (native) Keystore() (keystore.Store, error) {
	store, err := keystoredarwin.New(keystoredarwin.Service)
	if err != nil {
		return nil, err
	}
	return store, nil
}

func (native) Tray() (tray.Tray, error) { return traydarwin.New(), nil }
