package display

import (
	"context"
	"time"
)

const (
	lingerPeriod   = 15 * time.Second
	resizeInterval = 2 * time.Second
)

func (k *Keeper) Run(ctx context.Context) {
	defer k.remove()
	for ctx.Err() == nil {
		rearrange, pause := k.plan(time.Now())
		if rearrange != nil {
			rearrange()
			continue
		}
		var due <-chan time.Time
		if pause > 0 {
			due = time.After(pause)
		}
		select {
		case <-ctx.Done():
		case <-k.wake:
		case <-due:
		}
	}
}

func (k *Keeper) plan(now time.Time) (rearrange func(), pause time.Duration) {
	k.lock.Lock()
	defer k.lock.Unlock()
	usable := k.enabled && !k.failed
	if pause := k.firstSizeDue().Sub(now); usable && pause > 0 {
		return nil, pause
	}
	switch {
	case k.monitor == nil && usable && len(k.visitors) > 0:
		return k.create, 0
	case k.monitor == nil:
	case !usable:
		return k.remove, 0
	case len(k.visitors) == 0:
		if pause = k.vacantAt.Add(lingerPeriod).Sub(now); pause <= 0 {
			return k.remove, 0
		}
	case k.wanted != k.shown:
		if pause = k.resizeDue().Sub(now); pause <= 0 {
			return k.resize, 0
		}
	}
	k.settle()
	return nil, pause
}

func (k *Keeper) firstSizeDue() time.Time {
	var due time.Time
	for visitor := range k.visitors {
		if visitor.awaitsSize() && visitor.sizeBy.After(due) {
			due = visitor.sizeBy
		}
	}
	return due
}

func (k *Keeper) resizeDue() time.Time {
	due := k.rearranged.Add(resizeInterval)
	if k.quietAt.After(due) {
		return k.quietAt
	}
	return due
}

func (k *Keeper) create() {
	size := k.wantedSize()
	monitor, err := k.config.Open(size)
	k.lock.Lock()
	defer k.lock.Unlock()
	if err != nil {
		k.config.Log.Error("the virtual monitor could not be created", "error", err)
		k.failed = true
		if k.enabled {
			k.explain(ErrUnavailable)
		}
		return
	}
	k.config.Log.Info("created a virtual monitor", "width", size.Width, "height", size.Height)
	k.monitor, k.shown, k.rearranged = monitor, size, time.Now()
	k.explain(nil)
}

func (k *Keeper) resize() {
	size := k.wantedSize()
	if err := k.monitor.Resize(size); err != nil {
		k.config.Log.Warn("replacing the virtual monitor because it could not be resized", "error", err)
		k.remove()
		return
	}
	k.config.Log.Info("resized the virtual monitor", "width", size.Width, "height", size.Height)
	k.lock.Lock()
	defer k.lock.Unlock()
	k.shown, k.rearranged = size, time.Now()
}

func (k *Keeper) remove() {
	k.lock.Lock()
	monitor := k.monitor
	k.monitor = nil
	k.lock.Unlock()
	if monitor == nil {
		return
	}
	if err := monitor.Close(); err != nil {
		k.config.Log.Warn("the virtual monitor may still be there", "error", err)
		return
	}
	k.config.Log.Info("removed the virtual monitor")
}

func (k *Keeper) wantedSize() Size {
	k.lock.Lock()
	defer k.lock.Unlock()
	return k.wanted
}
