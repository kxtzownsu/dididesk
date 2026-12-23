package platform

import (
	"github.com/lucideproxy/dididesk/host/internal/autostart"
	"github.com/lucideproxy/dididesk/host/internal/cursor"
	"github.com/lucideproxy/dididesk/host/internal/input"
	"github.com/lucideproxy/dididesk/host/internal/keystore"
	"github.com/lucideproxy/dididesk/host/internal/media"
	"github.com/lucideproxy/dididesk/host/internal/tray"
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
