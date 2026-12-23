//go:build darwin

package darwin

import (
	"context"
	"os/exec"
	"sync"
	"time"
)

const (
	screenRecordingService = "ScreenCapture"
	accessibilityService   = "Accessibility"
	resetTimeout           = 5 * time.Second
)

type permission struct {
	service string
	bundle  string
	reset   func(service, bundle string)
	ask     func()
	cleared sync.Once
}

func systemPermission(service string, ask func()) *permission {
	return &permission{service: service, bundle: bundleIdentifier(), reset: resetDecision, ask: ask}
}

func (p *permission) request() {
	p.cleared.Do(func() {
		if p.bundle != "" {
			p.reset(p.service, p.bundle)
		}
	})
	p.ask()
}

func resetDecision(service, bundle string) {
	ctx, cancel := context.WithTimeout(context.Background(), resetTimeout)
	defer cancel()
	_ = exec.CommandContext(ctx, "/usr/bin/tccutil", "reset", service, bundle).Run()
}
