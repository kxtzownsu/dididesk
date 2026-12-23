//go:build darwin

package darwin

import "time"

type demand struct {
	fps  int
	area int
}

type sizer struct {
	rate    rate
	bitrate bitrateLimit
	load    loadLimit
}

func newSizer(initial rate) *sizer {
	return &sizer{rate: initial, bitrate: newBitrateLimit(initial.kbps)}
}

func (s *sizer) demand() demand {
	chosen := max(rungForFrameRate(s.rate.fps), s.bitrate.rung, s.load.rung)
	return demand{fps: s.rate.fps, area: ladder[chosen].area}
}

func (s *sizer) setRate(latest rate) { s.rate = latest }

func (s *sizer) review(now time.Time) { s.bitrate.review(s.rate.kbps, now) }

func (s *sizer) encoded(area int, took time.Duration, now time.Time) {
	s.load.encoded(area, took, frameInterval(s.rate.fps), now)
}

func (s *sizer) encoderReplaced() { s.load.forgetSamples() }
