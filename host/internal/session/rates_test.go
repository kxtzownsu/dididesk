package session

import (
	"context"
	"slices"
	"testing"
	"testing/synctest"
	"time"
)

func TestBitrateStaysInsideItsLimits(t *testing.T) {
	var applied []int
	governor := newBitrateGovernor(func(kbps int) { applied = append(applied, kbps) })
	governor.setEstimate(initialKbps + 10)
	governor.setEstimate(12_000)
	governor.setLimit(8_000)
	governor.setEstimate(20_000)
	governor.setLimit(90_000)
	governor.setEstimate(500_000)
	governor.setEstimate(1)
	governor.setLimit(300)
	governor.setEstimate(9_000)
	if want := []int{12_000, 8_000, 20_000, ceilingKbps, floorKbps, 300}; !slices.Equal(applied, want) {
		t.Fatalf("applied %v, want %v", applied, want)
	}
}

func TestSmallReductionsBelowTheLimitStillApply(t *testing.T) {
	governor := newBitrateGovernor(func(int) {})
	governor.setLimit(initialKbps - 100)
	if governor.current() != initialKbps-100 {
		t.Fatalf("runs at %d above the viewer's limit", governor.current())
	}
}

func TestKeyframeRequestsAreLimitedButNeverLost(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		var at []time.Duration
		start, requests := time.Now(), newKeyframeRequests()
		ctx, cancel := context.WithCancel(t.Context())
		go requests.run(ctx, func() { at = append(at, time.Since(start)) })
		for range 20 {
			requests.ask()
			time.Sleep(10 * time.Millisecond)
		}
		time.Sleep(time.Second)
		cancel()
		synctest.Wait()
		if !slices.Equal(at, []time.Duration{0, keyframeInterval}) {
			t.Fatalf("requested at %v", at)
		}
	})
}
