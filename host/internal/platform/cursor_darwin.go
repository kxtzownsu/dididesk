package platform

import (
	"github.com/lucideproxy/dididesk/host/internal/cursor"
	cursordarwin "github.com/lucideproxy/dididesk/host/internal/cursor/darwin"
)

func (native) Cursor() (cursor.Watcher, error) { return cursordarwin.New(), nil }
