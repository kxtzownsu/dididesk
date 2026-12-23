package platform

import (
	"errors"

	"github.com/coinbaselarper/opendesk/host/internal/cursor"
)

func (native) Cursor() (cursor.Watcher, error) { return nil, errors.ErrUnsupported }
