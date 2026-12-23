//go:build darwin

package darwin

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"sync"
	"time"

	"github.com/coinbaselarper/opendesk/host/internal/media"
)

const (
	displayCheckInterval = 250 * time.Millisecond
	stablePeriod         = 2 * time.Second
)

type captureSystem struct {
	permitted func() bool
	power     displayPower
	start     func(waiting mailbox, config media.Config) (displayCapture, error)
}

type screenFeed struct {
	system      captureSystem
	config      media.Config
	initialSize media.Size
	capture     displayCapture
	startedAt   time.Time
	recovery    recovery
	letSleep    func()
	waiting     mailbox
	frameRates  latestFrameRate
	failures    chan error
	cancel      context.CancelFunc
	supervising sync.WaitGroup
}

func NewScreenSource() media.Source {
	return newScreenSource(captureSystem{
		permitted: screenCapturePermitted,
		power:     &systemPower{},
		start:     startScreenCapture,
	}, newEncoder)
}

func newScreenSource(system captureSystem, newEncoder encoderFactory) *source {
	return newSource(func(ctx context.Context, config media.Config) (feed, error) {
		return openScreen(ctx, system, config)
	}, newEncoder)
}

func openScreen(ctx context.Context, system captureSystem, config media.Config) (feed, error) {
	opened := &screenFeed{
		system:     system,
		config:     config,
		waiting:    newMailbox(),
		frameRates: newLatestFrameRate(),
		failures:   make(chan error, 1),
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
	capture, err := s.system.start(s.waiting, s.config)
	if err != nil {
		return err
	}
	s.capture = capture
	s.startedAt = time.Now()
	return nil
}

func (s *screenFeed) supervise(ctx context.Context) {
	defer s.allowSleep()
	defer s.stopCapture()
	checks := time.NewTicker(displayCheckInterval)
	defer checks.Stop()
	for {
		var err error
		select {
		case <-ctx.Done():
			return
		case fps := <-s.frameRates:
			s.changeFrameRate(fps)
		case cause := <-s.stopped():
			err = s.captureStopped(cause)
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

func (s *screenFeed) captureStopped(cause error) error {
	slog.Warn("screen capture stopped", "error", cause)
	s.stopCapture()
	return s.giveUpOn(cause)
}

func (s *screenFeed) checkCapture(ctx context.Context) error {
	if s.capture != nil && !s.system.power.asleep() && !s.capture.displayChanged() {
		if time.Since(s.startedAt) >= stablePeriod {
			s.recovery.succeeded()
		}
		return nil
	}
	s.stopCapture()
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

func (s *screenFeed) changeFrameRate(fps int) {
	s.config.FPS = fps
	if s.capture == nil {
		return
	}
	if err := s.capture.setFrameRate(fps); err != nil {
		slog.Warn("keeping the previous capture frame rate", "error", err)
	}
}

func (s *screenFeed) stopCapture() {
	if s.capture != nil {
		s.capture.stop()
		s.capture = nil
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

func (s *screenFeed) setFrameRate(fps int) { s.frameRates.set(fps) }

func (s *screenFeed) close() {
	s.cancel()
	s.supervising.Wait()
	s.waiting.discard()
}
