//go:build darwin

package darwin

import (
	"context"
	"fmt"
	"log/slog"
	"time"

	"github.com/coinbaselarper/opendesk/host/internal/media"
)

type feed interface {
	size() media.Size
	pictures() <-chan picture
	failed() <-chan error
	setFrameRate(fps int)
	close()
}

type stream struct {
	feed       feed
	controls   *controls
	newEncoder encoderFactory
	deliver    func(media.Frame)

	settings    encoderSettings
	encoder     videoEncoder
	recovery    recovery
	retryAt     time.Time
	current     *picture
	keyframeDue bool
	undelivered bool
	refresh     *time.Timer
}

func (s *stream) run(ctx context.Context) error {
	s.refresh = time.NewTimer(retryDelay)
	defer s.release()
	for {
		select {
		case <-ctx.Done():
			return nil
		case err := <-s.feed.failed():
			return err
		case next := <-s.feed.pictures():
			s.replaceCurrent(next)
		case <-s.controls.changed:
			if err := s.applyControls(); err != nil {
				return err
			}
			continue
		case <-s.refresh.C:
			if !s.prepareRefresh() {
				continue
			}
		}
		if err := s.applyWaitingControls(); err != nil {
			return err
		}
		if err := s.encodeCurrent(ctx); err != nil {
			return err
		}
	}
}

func (s *stream) prepareRefresh() bool {
	select {
	case next := <-s.feed.pictures():
		s.replaceCurrent(next)
		return true
	default:
	}
	if s.current == nil || !s.keyframeDue && !s.undelivered {
		return false
	}
	if !s.undelivered {
		s.current.capturedAt = time.Now()
	}
	return true
}

func (s *stream) replaceCurrent(next picture) {
	if s.current != nil {
		s.current.surface.release()
	}
	s.current = &next
	s.undelivered = true
}

func (s *stream) applyWaitingControls() error {
	select {
	case <-s.controls.changed:
		return s.applyControls()
	default:
		return nil
	}
}

func (s *stream) applyControls() error {
	latest, keyframe := s.controls.take()
	if keyframe {
		s.keyframeDue = true
		s.refresh.Reset(s.refreshDelay())
	}
	if latest.fps != s.settings.fps {
		s.feed.setFrameRate(latest.fps)
	}
	if latest == (rate{kbps: s.settings.kbps, fps: s.settings.fps}) {
		return nil
	}
	s.settings.kbps, s.settings.fps = latest.kbps, latest.fps
	if s.encoder == nil {
		return nil
	}
	if err := s.encoder.setRate(latest.kbps, latest.fps); err != nil {
		return s.encoderBroke(err)
	}
	return nil
}

func (s *stream) encodeCurrent(ctx context.Context) error {
	if err := s.ensureEncoder(s.current.surface.size()); err != nil {
		return s.encoderBroke(err)
	}
	if s.encoder == nil {
		return nil
	}
	started := time.Now()
	unit, err := s.encoder.encode(s.current.surface, s.keyframeDue)
	if err != nil {
		return s.encoderBroke(err)
	}
	encodeTime := time.Since(started)
	s.recovery.succeeded()
	if unit.dropped() {
		s.refresh.Reset(s.refreshDelay())
		return nil
	}
	if unit.keyframe {
		s.keyframeDue = false
	}
	s.undelivered = false
	if ctx.Err() != nil {
		return nil
	}
	s.deliver(media.Frame{
		Data:       unit.data,
		Keyframe:   unit.keyframe,
		Size:       s.settings.size,
		CapturedAt: s.current.capturedAt,
		EncodeTime: encodeTime,
	})
	return nil
}

func (s *stream) ensureEncoder(size media.Size) error {
	if s.encoder != nil && s.settings.size == size || time.Now().Before(s.retryAt) {
		return nil
	}
	s.closeEncoder()
	s.settings.size = size
	encoder, err := s.newEncoder(s.settings)
	if err != nil {
		return err
	}
	s.encoder = encoder
	s.keyframeDue = true
	return nil
}

func (s *stream) encoderBroke(err error) error {
	s.closeEncoder()
	if s.recovery.exhausted() {
		return fmt.Errorf("video encoder did not recover: %w", err)
	}
	slog.Warn("restarting the video encoder", "error", err)
	s.undelivered = true
	s.retryAt = time.Now().Add(retryDelay)
	s.refresh.Reset(retryDelay)
	return nil
}

func (s *stream) refreshDelay() time.Duration {
	return 2 * time.Second / time.Duration(s.settings.fps)
}

func (s *stream) closeEncoder() {
	if s.encoder != nil {
		s.encoder.close()
		s.encoder = nil
	}
}

func (s *stream) release() {
	s.refresh.Stop()
	s.feed.close()
	if s.current != nil {
		s.current.surface.release()
	}
	s.closeEncoder()
}
