package platform

import (
	"github.com/lucideproxy/opendesk/host/internal/cursor"
	cursordarwin "github.com/lucideproxy/opendesk/host/internal/cursor/darwin"
)

func (n native) Cursor() (cursor.Watcher, error) { return cursordarwin.New(n.shared), nil }
