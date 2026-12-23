package platform

import displaydarwin "github.com/lucideproxy/opendesk/host/internal/display/darwin"

type native struct{ shared *displaydarwin.Shared }

func New() Platform { return native{shared: displaydarwin.NewShared()} }

func (native) Name() string { return "macos" }
