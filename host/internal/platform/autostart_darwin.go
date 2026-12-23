package platform

import (
	"github.com/lucideproxy/dididesk/host/internal/autostart"
	autostartdarwin "github.com/lucideproxy/dididesk/host/internal/autostart/darwin"
)

func (native) Autostart() (autostart.Setting, error) {
	setting, err := autostartdarwin.New()
	if err != nil {
		return nil, err
	}
	return setting, nil
}
