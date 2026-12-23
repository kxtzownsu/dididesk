package platform

import (
	"errors"

	"github.com/coinbaselarper/opendesk/host/internal/input"
	"github.com/coinbaselarper/opendesk/host/internal/keystore"
	"github.com/coinbaselarper/opendesk/host/internal/tray"
)

func (native) Injector() (input.Injector, error) { return nil, errors.ErrUnsupported }

func (native) Keystore() (keystore.Store, error) { return nil, errors.ErrUnsupported }

func (native) Tray() (tray.Tray, error) { return nil, errors.ErrUnsupported }
