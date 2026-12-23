package platform

import (
	"errors"

	"github.com/coinbaselarper/opendesk/host/internal/media"
)

func (native) ScreenSource() (media.Source, error) { return nil, errors.ErrUnsupported }

func (native) PatternSource() (media.Source, error) { return nil, errors.ErrUnsupported }
