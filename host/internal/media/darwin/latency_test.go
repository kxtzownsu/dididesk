//go:build darwin

package darwin

import (
	"slices"
	"testing"
	"time"

	"github.com/coinbaselarper/opendesk/host/internal/media"
)

func measureLatency(b *testing.B, profile media.Profile) {
	const warmup = 30
	frames := make(chan [2]time.Duration, 1)
	source := NewPatternSource()
	config := media.Config{FPS: 60, BitrateKbps: 8000, Profile: profile}
	err := source.Start(b.Context(), config, func(frame media.Frame) {
		select {
		case frames <- [2]time.Duration{frame.EncodeTime, time.Since(frame.CapturedAt)}:
		case <-b.Context().Done():
		}
	})
	if err != nil {
		b.Fatal(err)
	}
	for range warmup {
		<-frames
	}
	var encode, total []time.Duration
	for range b.N {
		sample := <-frames
		encode = append(encode, sample[0])
		total = append(total, sample[1])
	}
	b.StopTimer()
	go func() {
		for range frames {
		}
	}()
	if err := source.Close(); err != nil {
		b.Fatal(err)
	}
	close(frames)
	report(b, "encode", encode)
	report(b, "capture-to-deliver", total)
}

func report(b *testing.B, name string, samples []time.Duration) {
	slices.Sort(samples)
	milliseconds := func(index int) float64 { return float64(samples[index].Microseconds()) / 1000 }
	b.ReportMetric(milliseconds(len(samples)/2), name+"-median-ms")
	b.ReportMetric(milliseconds(len(samples)*95/100), name+"-p95-ms")
}
