package session

import "github.com/pion/webrtc/v4"

const maxPointerBuffered = 1 << 10

func (a *attempt) watchCursor() *cursorFeed {
	if !a.drawsCursor || a.config.OpenCursor == nil {
		return nil
	}
	watcher, err := a.config.OpenCursor()
	if err != nil {
		a.log.Info("the cursor stays in the video", "reason", err)
		return nil
	}
	feed := newCursorFeed(a.ctx, cursorSender{tell: a.control.send, move: a.sendPosition})
	a.tasks.Go(func() {
		if err := feed.watch(watcher); err != nil {
			a.log.Warn("the cursor can't be followed any more", "error", err)
		}
	})
	if !feed.awaitFirst() {
		a.log.Info("the cursor stays in the video", "reason", "no cursor was reported in time")
		return nil
	}
	return feed
}

func (a *attempt) sendPosition(packet []byte) error {
	if a.pointer.ReadyState() != webrtc.DataChannelStateOpen || a.pointer.BufferedAmount() > maxPointerBuffered {
		return errPointerBusy
	}
	return a.pointer.Send(packet)
}
