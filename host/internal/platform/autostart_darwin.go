package platform

import (
	"github.com/coinbaselarper/opendesk/host/internal/autostart"
	autostartdarwin "github.com/coinbaselarper/opendesk/host/internal/autostart/darwin"
)

func (native) Autostart() (autostart.Setting, error) {
	setting, err := autostartdarwin.New()
	if err != nil {
		return nil, err
	}
	return setting, nil
}
