//go:build darwin

package darwin

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"sync"
	"time"

	displaydarwin "github.com/lucideproxy/opendesk/host/internal/display/darwin"
	"github.com/lucideproxy/opendesk/host/internal/media"
)

const (
	displayCheckInterval = 250 * time.Millisecond
	stablePeriod         = 2 * time.Second
)

var errDisplayUnsettled = fmt.Errorf("%w: the display keeps changing", media.ErrUnavailable)

type captureSystem struct {
	permitted  func() bool
	power      displayPower
	isChanging func() bool
	start      func(waiting mailbox, config media.Config, wanted demand) (displayCapture, error)
}

type screenFeed struct {
	system      captureSystem
	config      media.Config
	wanted      demand
	initialSize media.Size
	capture     displayCapture
	startedAt   time.Time
	recovery    recovery
	letSleep    func()
	waiting     mailbox
	demands     latest[demand]
	failures    chan error
	cancel      context.CancelFunc
	supervising sync.WaitGroup
}

func NewScreenSource(shared *displaydarwin.Shared) media.Source {
	return newScreenSource(captureSystem{
		permitted:  screenCapturePermitted,
		power:      &systemPower{shared: shared},
		isChanging: shared.IsChanging,
		start: func(waiting mailbox, config media.Config, wanted demand) (displayCapture, error) {
			return startScreenCapture(shared, waiting, config, wanted)
		},
	}, newEncoder)
}

func newScreenSource(system captureSystem, newEncoder encoderFactory) *source {
	return newSource(func(ctx context.Context, config media.Config, wanted demand) (feed, error) {
		return openScreen(ctx, system, config, wanted)
	}, newEncoder)
}

func openScreen(ctx context.Context, system captureSystem, config media.Config, wanted demand) (feed, error) {
	opened := &screenFeed{
		system:   system,
		config:   config,
		wanted:   wanted,
		waiting:  newMailbox(),
		demands:  newLatest[demand](),
		failures: make(chan error, 1),
	}
	if err := opened.startFirstCapture(ctx); err != nil {
		opened.allowSleep()
		return nil, err
	}
	opened.initialSize = opened.capture.size()
	ctx, opened.cancel = context.WithCancel(ctx)
	opened.supervising.Go(func() { opened.supervise(ctx) })
	return opened, nil
}

func (s *screenFeed) startFirstCapture(ctx context.Context) error {
	deadline := time.Now().Add(displayWakeTimeout)
	for {
		err := s.startCapture(ctx)
		if !errors.Is(err, errNoDisplay) || time.Now().After(deadline) {
			return err
		}
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-time.After(displayCheckInterval):
		}
	}
}

func (s *screenFeed) startCapture(ctx context.Context) error {
	if !s.system.permitted() {
		return media.ErrPermission
	}
	if err := wakeDisplay(ctx, s.system.power); err != nil {
		return err
	}
	s.preventSleep()
	capture, err := await(ctx, func() (displayCapture, error) {
		return s.system.start(s.waiting, s.config, s.wanted)
	}, func(abandoned displayCapture) {
		abandoned.detach()
		s.waiting.discard()
		abandoned.finish()
	})
	if err != nil {
		return err
	}
	s.capture = capture
	s.startedAt = time.Now()
	return nil
}

func (s *screenFeed) supervise(ctx context.Context) {
	defer s.allowSleep()
	defer s.stopCapture(ctx)
	checks := time.NewTicker(displayCheckInterval)
	defer checks.Stop()
	for {
		var err error
		select {
		case <-ctx.Done():
			return
		case s.wanted = <-s.demands:
			s.reconfigure(ctx)
		case cause := <-s.stopped():
			err = s.captureStopped(ctx, cause)
		case <-checks.C:
			err = s.checkCapture(ctx)
		}
		if err != nil {
			s.failures <- err
			return
		}
	}
}

func (s *screenFeed) stopped() <-chan error {
	if s.capture == nil {
		return nil
	}
	return s.capture.stopped()
}

func (s *screenFeed) captureStopped(ctx context.Context, cause error) error {
	slog.Warn("screen capture stopped", "error", cause)
	wasReplaced := s.system.isChanging() || s.capture.change() == displayReplaced
	s.stopCapture(ctx)
	if wasReplaced {
		s.recovery.succeeded()
		return nil
	}
	return s.giveUpOn(cause)
}

func (s *screenFeed) checkCapture(ctx context.Context) error {
	change := displaySteady
	if s.capture != nil {
		change = s.capture.change()
	}
	if s.system.isChanging() {
		return nil
	}
	if s.capture != nil {
		if change == displaySteady && !s.system.power.asleep() {
			if time.Since(s.startedAt) >= stablePeriod {
				s.recovery.succeeded()
			}
			return nil
		}
		s.stopCapture(ctx)
		if change == displayReplaced {
			s.recovery.succeeded()
		} else if s.recovery.exhausted() {
			return errDisplayUnsettled
		}
	}
	if err := s.startCapture(ctx); err != nil {
		slog.Warn("screen capture did not restart", "error", err)
		return s.giveUpOn(err)
	}
	return nil
}

func (s *screenFeed) giveUpOn(err error) error {
	if isPermanent(err) {
		return err
	}
	if s.recovery.exhausted() {
		return fmt.Errorf("screen capture did not recover: %w", err)
	}
	return nil
}

func isPermanent(err error) bool {
	return errors.Is(err, media.ErrPermission) || errors.Is(err, errStoppedByUser)
}

func (s *screenFeed) reconfigure(ctx context.Context) {
	if s.capture == nil {
		return
	}
	if err := s.capture.reconfigure(ctx, s.wanted); err != nil {
		slog.Warn("keeping the previous capture settings", "error", err)
	}
}

func (s *screenFeed) stopCapture(ctx context.Context) {
	if s.capture == nil {
		return
	}
	stopping := s.capture
	s.capture = nil
	stopping.detach()
	if err := awaitDone(ctx, func() error {
		stopping.finish()
		return nil
	}); err != nil {
		slog.Debug("not waiting for screen capture to confirm that it stopped", "error", err)
	}
}

func (s *screenFeed) preventSleep() {
	if s.letSleep != nil {
		return
	}
	release, err := s.system.power.keepAwake()
	if err != nil {
		slog.Warn("the display may fall asleep while it is shared", "error", err)
		return
	}
	s.letSleep = release
}

func (s *screenFeed) allowSleep() {
	if s.letSleep != nil {
		s.letSleep()
		s.letSleep = nil
	}
}

func (s *screenFeed) size() media.Size { return s.initialSize }

func (s *screenFeed) pictures() <-chan picture { return s.waiting }

func (s *screenFeed) failed() <-chan error { return s.failures }

func (s *screenFeed) adjust(wanted demand) { s.demands.set(wanted) }

func (s *screenFeed) close() {
	s.cancel()
	s.supervising.Wait()
	s.waiting.discard()
}
