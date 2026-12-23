package platform

import (
	"github.com/coinbaselarper/opendesk/host/internal/cursor"
	cursordarwin "github.com/coinbaselarper/opendesk/host/internal/cursor/darwin"
)

func (native) Cursor() (cursor.Watcher, error) { return cursordarwin.New(), nil }
