package platform

import (
	"github.com/lucideproxy/dididesk/host/internal/media"
	mediadarwin "github.com/lucideproxy/dididesk/host/internal/media/darwin"
)

func (native) ScreenSource() (media.Source, error) { return mediadarwin.NewScreenSource(), nil }

func (native) PatternSource() (media.Source, error) { return mediadarwin.NewPatternSource(), nil }
