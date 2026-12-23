package platform

import (
	"github.com/coinbaselarper/opendesk/host/internal/input"
	inputdarwin "github.com/coinbaselarper/opendesk/host/internal/input/darwin"
	"github.com/coinbaselarper/opendesk/host/internal/keystore"
	keystoredarwin "github.com/coinbaselarper/opendesk/host/internal/keystore/darwin"
	"github.com/coinbaselarper/opendesk/host/internal/tray"
	traydarwin "github.com/coinbaselarper/opendesk/host/internal/tray/darwin"
)

func (native) Injector() (input.Injector, error) {
	injector, err := inputdarwin.New()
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
