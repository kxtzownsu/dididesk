package platform

import (
	"github.com/lucideproxy/opendesk/host/internal/media"
	mediadarwin "github.com/lucideproxy/opendesk/host/internal/media/darwin"
)

func (native) ScreenSource() (media.Source, error) { return mediadarwin.NewScreenSource(), nil }

func (native) PatternSource() (media.Source, error) { return mediadarwin.NewPatternSource(), nil }
