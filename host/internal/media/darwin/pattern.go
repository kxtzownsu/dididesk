//go:build darwin

package darwin

import (
	"context"
	"fmt"
	"sync"
	"time"

	"github.com/coinbaselarper/opendesk/host/internal/media"
	"github.com/coinbaselarper/opendesk/host/internal/media/pattern"
)

var patternSize = media.Size{Width: 1920, Height: 1080}

type patternFeed struct {
	painter  *pattern.Painter
	pool     *surfacePool
	waiting  mailbox
	demands  latest[demand]
	failures chan error
	stop     context.CancelFunc
	painting sync.WaitGroup
}

func NewPatternSource() media.Source { return newSource(openPattern, newEncoder) }

func openPattern(ctx context.Context, config media.Config, wanted demand) (feed, error) {
	size := fit(patternSize, config.MaxSize, largestArea)
	pool, err := newSurfacePool(size)
	if err != nil {
		return nil, err
	}
	ctx, stop := context.WithCancel(ctx)
	opened := &patternFeed{
		painter:  pattern.New(size),
		pool:     pool,
		demands:  newLatest[demand](),
		waiting:  newMailbox(),
		failures: make(chan error, 1),
		stop:     stop,
	}
	opened.painting.Go(func() { opened.paintUntilStopped(ctx, wanted.fps) })
	return opened, nil
}

func (p *patternFeed) paintUntilStopped(ctx context.Context, fps int) {
	schedule := newPacer(time.Now(), fps)
	next := time.NewTimer(0)
	defer next.Stop()
	var frame uint32
	for {
		select {
		case <-ctx.Done():
			return
		case wanted := <-p.demands:
			schedule.changeRate(wanted.fps, frame)
		case <-next.C:
			now := time.Now()
			frame = schedule.frameAt(now)
			if err := p.paint(frame, now); err != nil {
				p.failures <- fmt.Errorf("paint test pattern: %w", err)
				return
			}
		}
		next.Reset(time.Until(schedule.deadline(frame + 1)))
	}
}

func (p *patternFeed) paint(frame uint32, capturedAt time.Time) error {
	target, err := p.pool.take()
	if err != nil {
		return err
	}
	err = target.paint(func(pixels []byte, stride int) {
		p.painter.Paint(pixels, stride, frame, capturedAt)
	})
	if err != nil {
		target.release()
		return err
	}
	p.waiting.put(picture{surface: target, capturedAt: capturedAt})
	return nil
}

func (p *patternFeed) size() media.Size { return p.painter.Size() }

func (p *patternFeed) pictures() <-chan picture { return p.waiting }

func (p *patternFeed) failed() <-chan error { return p.failures }

func (p *patternFeed) adjust(wanted demand) { p.demands.set(wanted) }

func (p *patternFeed) close() {
	p.stop()
	p.painting.Wait()
	p.waiting.discard()
	p.pool.release()
}
