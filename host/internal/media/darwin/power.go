//go:build darwin

package darwin

/*
#include "power.h"
*/
import "C"

import (
	"context"
	"fmt"
	"log/slog"
	"time"

	displaydarwin "github.com/lucideproxy/opendesk/host/internal/display/darwin"
	"github.com/lucideproxy/opendesk/host/internal/media"
)

const (
	displayWakeTimeout  = 5 * time.Second
	displayWakeInterval = 50 * time.Millisecond
)

var errDisplayAsleep = fmt.Errorf("%w: the display did not wake up", media.ErrUnavailable)

type displayPower interface {
	declareActivity() error
	asleep() bool
	keepAwake() (release func(), err error)
}

type systemPower struct {
	shared   *displaydarwin.Shared
	activity C.IOPMAssertionID
}

func (p *systemPower) declareActivity() error {
	return powerError("declare user activity", C.od_power_declare_activity(&p.activity))
}

func (p *systemPower) asleep() bool {
	shown, err := p.shared.Current()
	return err != nil || bool(C.od_power_display_asleep(C.uint32_t(shown.ID)))
}

func (p *systemPower) keepAwake() (func(), error) {
	var assertion C.IOPMAssertionID
	if err := powerError("keep display awake", C.od_power_keep_display_awake(&assertion)); err != nil {
		return nil, err
	}
	return func() {
		if err := powerError("let display sleep", C.IOPMAssertionRelease(assertion)); err != nil {
			slog.Warn("display may stay awake", "error", err)
		}
	}, nil
}

func powerError(action string, status C.IOReturn) error {
	if status == C.kIOReturnSuccess {
		return nil
	}
	return fmt.Errorf("%s: IOKit status %#x", action, uint32(status))
}

func wakeDisplay(ctx context.Context, power displayPower) error {
	if err := power.declareActivity(); err != nil {
		slog.Warn("could not wake the display", "error", err)
	}
	if !power.asleep() {
		return nil
	}
	ctx, cancel := context.WithTimeoutCause(ctx, displayWakeTimeout, errDisplayAsleep)
	defer cancel()
	checks := time.NewTicker(displayWakeInterval)
	defer checks.Stop()
	for {
		select {
		case <-ctx.Done():
			return context.Cause(ctx)
		case <-checks.C:
			if !power.asleep() {
				return nil
			}
		}
	}
}
