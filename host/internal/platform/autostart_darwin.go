package platform

import (
	"errors"

	"github.com/coinbaselarper/opendesk/host/internal/autostart"
)

func (native) Autostart() (autostart.Setting, error) { return nil, errors.ErrUnsupported }
