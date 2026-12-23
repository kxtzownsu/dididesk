//go:build darwin

package darwin

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"sync"

	"github.com/coinbaselarper/opendesk/host/internal/media"
)

var errAlreadyStarted = errors.New("video source is already started")

type feedOpener func(ctx context.Context, config media.Config) (feed, error)

type source struct {
	open       feedOpener
	newEncoder encoderFactory
	failures   chan error

	lifecycle sync.Mutex
	running   *run

	controlsMutex sync.Mutex
	controls      *controls
}

type run struct {
	cancel   context.CancelFunc
	finished chan struct{}
}

func newSource(open feedOpener, newEncoder encoderFactory) *source {
	return &source{open: open, newEncoder: newEncoder, failures: make(chan error, 1)}
}

func (s *source) Start(ctx context.Context, config media.Config, deliver func(media.Frame)) error {
	s.lifecycle.Lock()
	defer s.lifecycle.Unlock()
	if s.running != nil {
		return errAlreadyStarted
	}
	if config.FPS <= 0 || config.BitrateKbps <= 0 {
		return fmt.Errorf("invalid video config: %d fps at %d kbps", config.FPS, config.BitrateKbps)
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	feed, err := s.open(ctx, config)
	if err != nil {
		return err
	}
	settings := encoderSettings{size: feed.size(), fps: config.FPS, kbps: config.BitrateKbps, profile: config.Profile}
	encoder, err := s.newEncoder(settings)
	if err != nil {
		feed.close()
		return err
	}
	s.discardOldFailure()
	controls := newControls(rate{kbps: config.BitrateKbps, fps: config.FPS})
	s.useControls(controls)
	s.launch(ctx, &stream{
		feed:       feed,
		controls:   controls,
		newEncoder: s.newEncoder,
		deliver:    deliver,
		settings:   settings,
		encoder:    encoder,
	})
	return nil
}

func (s *source) launch(parent context.Context, stream *stream) {
	ctx, cancel := context.WithCancel(parent)
	current := &run{cancel: cancel, finished: make(chan struct{})}
	s.running = current
	go func() {
		defer close(current.finished)
		defer cancel()
		if err := stream.run(ctx); err != nil && ctx.Err() == nil {
			s.failures <- err
		}
	}()
}

func (s *source) RequestKeyframe() { s.adjust((*controls).requestKeyframe) }

func (s *source) SetBitrate(kbps int) { s.adjust(func(c *controls) { c.setBitrate(kbps) }) }

func (s *source) SetFrameRate(fps int) { s.adjust(func(c *controls) { c.setFrameRate(fps) }) }

func (s *source) Failed() <-chan error { return s.failures }

func (s *source) Close() error {
	s.lifecycle.Lock()
	defer s.lifecycle.Unlock()
	if s.running == nil {
		return nil
	}
	s.useControls(nil)
	s.running.cancel()
	<-s.running.finished
	s.running = nil
	return nil
}

func (s *source) useControls(current *controls) {
	s.controlsMutex.Lock()
	defer s.controlsMutex.Unlock()
	s.controls = current
}

func (s *source) adjust(change func(*controls)) {
	s.controlsMutex.Lock()
	defer s.controlsMutex.Unlock()
	if s.controls != nil {
		change(s.controls)
	}
}

func (s *source) discardOldFailure() {
	select {
	case outdated := <-s.failures:
		slog.Warn("starting again after an unread failure", "error", outdated)
	default:
	}
}
