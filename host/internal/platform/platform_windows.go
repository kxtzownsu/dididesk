package platform

import (
	"errors"

	"github.com/lucideproxy/dididesk/host/internal/autostart"
	"github.com/lucideproxy/dididesk/host/internal/cursor"
	"github.com/lucideproxy/dididesk/host/internal/input"
	"github.com/lucideproxy/dididesk/host/internal/keystore"
	"github.com/lucideproxy/dididesk/host/internal/media"
	"github.com/lucideproxy/dididesk/host/internal/tray"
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
