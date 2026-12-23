package platform

import "github.com/lucideproxy/opendesk/host/internal/display"

func (n native) VirtualMonitor() (display.Opener, error) { return n.shared.OpenMonitor, nil }
