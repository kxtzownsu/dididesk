package platform

import (
	"github.com/lucideproxy/dididesk/host/internal/input"
	inputdarwin "github.com/lucideproxy/dididesk/host/internal/input/darwin"
	"github.com/lucideproxy/dididesk/host/internal/keystore"
	keystoredarwin "github.com/lucideproxy/dididesk/host/internal/keystore/darwin"
	"github.com/lucideproxy/dididesk/host/internal/tray"
	traydarwin "github.com/lucideproxy/dididesk/host/internal/tray/darwin"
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
