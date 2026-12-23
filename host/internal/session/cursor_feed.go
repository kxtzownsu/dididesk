package session

import (
	"context"
	"sync"
	"time"

	"github.com/coinbaselarper/opendesk/host/internal/cursor"
	"github.com/coinbaselarper/opendesk/host/internal/protocol"
)

const firstCursorLimit = 250 * time.Millisecond

type cursorFeed struct {
	sender  cursorSender
	checked *cursor.Shape
	ctx     context.Context
	cancel  context.CancelFunc

	lock    sync.Mutex
	latest  cursor.State
	inVideo bool

	reported sync.Once
	first    chan struct{}
	gone     sync.Once
	lost     chan struct{}
	wake     chan struct{}
}

func newCursorFeed(ctx context.Context, sender cursorSender) *cursorFeed {
	ctx, cancel := context.WithCancel(ctx)
	return &cursorFeed{
		sender: sender, ctx: ctx, cancel: cancel,
		first: make(chan struct{}), lost: make(chan struct{}), wake: make(chan struct{}, 1),
	}
}

func (f *cursorFeed) watch(watcher cursor.Watcher) error {
	defer f.lose()
	return watcher.Watch(f.ctx, f.update)
}

func (f *cursorFeed) lose() {
	f.cancel()
	f.gone.Do(func() { close(f.lost) })
}

func (f *cursorFeed) update(state cursor.State) {
	f.lock.Lock()
	f.latest = state
	f.lock.Unlock()
	f.reported.Do(func() { close(f.first) })
	f.nudge()
}

func (f *cursorFeed) returnToVideo() {
	f.lock.Lock()
	f.inVideo = true
	f.lock.Unlock()
	f.nudge()
}

func (f *cursorFeed) nudge() {
	select {
	case f.wake <- struct{}{}:
	default:
	}
}

func (f *cursorFeed) state() (latest cursor.State, inVideo bool) {
	f.lock.Lock()
	defer f.lock.Unlock()
	return f.latest, f.inVideo
}

func (f *cursorFeed) awaitFirst() bool {
	limit := time.NewTimer(firstCursorLimit)
	defer limit.Stop()
	select {
	case <-f.first:
		return true
	case <-f.lost:
	case <-limit.C:
		f.lose()
	}
	return false
}

func (f *cursorFeed) run(ctx context.Context) {
	for {
		state, inVideo := f.state()
		if inVideo && f.sender.showVideo() {
			return
		}
		next := cursorRetry
		if !inVideo {
			next = f.follow(state)
		}
		timer := time.NewTimer(next)
		select {
		case <-ctx.Done():
		case <-f.wake:
		case <-timer.C:
		}
		timer.Stop()
		if ctx.Err() != nil {
			return
		}
	}
}

func (f *cursorFeed) follow(state cursor.State) time.Duration {
	if state.Shape != nil && !f.canShow(state) {
		f.lose()
		return positionRepeat
	}
	return f.sender.follow(state, time.Now())
}

func (f *cursorFeed) canShow(state cursor.State) bool {
	if state.Shape != f.checked && !canSend(state.Shape) {
		return false
	}
	f.checked = state.Shape
	return protocol.IsDisplayWidth(state.DisplayWidth)
}
