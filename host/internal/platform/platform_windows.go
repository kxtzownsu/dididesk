package platform

import (
	"errors"

	"github.com/coinbaselarper/opendesk/host/internal/autostart"
	"github.com/coinbaselarper/opendesk/host/internal/cursor"
	"github.com/coinbaselarper/opendesk/host/internal/input"
	"github.com/coinbaselarper/opendesk/host/internal/keystore"
	"github.com/coinbaselarper/opendesk/host/internal/media"
	"github.com/coinbaselarper/opendesk/host/internal/tray"
)

type native struct{}

func New() Platform { return native{} }

func (native) Name() string { return "windows" }

func (native) ScreenSource() (media.Source, error) { return nil, errors.ErrUnsupported }

func (native) PatternSource() (media.Source, error) { return nil, errors.ErrUnsupported }

func (native) Cursor() (cursor.Watcher, error) { return nil, errors.ErrUnsupported }

func (native) Injector() (input.Injector, error) { return nil, errors.ErrUnsupported }

func (native) Keystore() (keystore.Store, error) { return nil, errors.ErrUnsupported }

func (native) Tray() (tray.Tray, error) { return nil, errors.ErrUnsupported }

func (native) Autostart() (autostart.Setting, error) { return nil, errors.ErrUnsupported }
