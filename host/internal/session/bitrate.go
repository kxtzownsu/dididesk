package session

import "sync"

const (
	initialKbps     = 6_000
	floorKbps       = 250
	ceilingKbps     = 50_000
	estimatorKbps   = 1_000
	minChangeDivide = 20
)

type bitrateGovernor struct {
	lock     sync.Mutex
	estimate int
	limit    int
	applied  int
	apply    func(kbps int)
}

func newBitrateGovernor(apply func(kbps int)) *bitrateGovernor {
	return &bitrateGovernor{estimate: initialKbps, limit: ceilingKbps, applied: initialKbps, apply: apply}
}

func (g *bitrateGovernor) setEstimate(kbps int) {
	g.lock.Lock()
	defer g.lock.Unlock()
	g.estimate = kbps
	g.update()
}

func (g *bitrateGovernor) setLimit(kbps int) {
	g.lock.Lock()
	defer g.lock.Unlock()
	g.limit = kbps
	g.update()
}

func (g *bitrateGovernor) current() int {
	g.lock.Lock()
	defer g.lock.Unlock()
	return g.applied
}

func (g *bitrateGovernor) update() {
	target := max(floorKbps, min(g.estimate, g.limit, ceilingKbps))
	change := target - g.applied
	if change == 0 || max(change, -change) < g.applied/minChangeDivide && g.applied <= g.limit {
		return
	}
	g.applied = target
	g.apply(target)
}
