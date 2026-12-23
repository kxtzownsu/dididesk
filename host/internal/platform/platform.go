package platform

import (
	"github.com/coinbaselarper/opendesk/host/internal/autostart"
	"github.com/coinbaselarper/opendesk/host/internal/cursor"
	"github.com/coinbaselarper/opendesk/host/internal/input"
	"github.com/coinbaselarper/opendesk/host/internal/keystore"
	"github.com/coinbaselarper/opendesk/host/internal/media"
	"github.com/coinbaselarper/opendesk/host/internal/tray"
)

type Platform interface {
	Name() string
	ScreenSource() (media.Source, error)
	PatternSource() (media.Source, error)
	Cursor() (cursor.Watcher, error)
	Injector() (input.Injector, error)
	Keystore() (keystore.Store, error)
	Tray() (tray.Tray, error)
	Autostart() (autostart.Setting, error)
}
