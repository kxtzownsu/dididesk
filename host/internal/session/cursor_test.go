package session

import (
	"bytes"
	"context"
	"errors"
	"slices"
	"sync"
	"testing"
	"testing/synctest"
	"time"

	"github.com/coinbaselarper/opendesk/host/internal/cursor"
	"github.com/coinbaselarper/opendesk/host/internal/media"
	"github.com/coinbaselarper/opendesk/host/internal/protocol"
	"github.com/coinbaselarper/opendesk/host/internal/trust"
)

var (
	arrow = fakeShape(1)
	beam  = fakeShape(2)
)

func fakeShape(seed byte) *cursor.Shape {
	png := append([]byte("\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR"), 0, 0, 0, 16, 0, 0, 0, 24)
	png = append(png, bytes.Repeat([]byte{seed}, 24)...)
	return &cursor.Shape{PNG: png, Width: 16, Height: 24, HotspotX: 1, HotspotY: 2}
}

type fakeWatcher struct {
	states  chan cursor.State
	fail    chan error
	stopped chan struct{}
}

func newFakeWatcher() *fakeWatcher {
	return &fakeWatcher{states: make(chan cursor.State, 64), fail: make(chan error, 1), stopped: make(chan struct{})}
}

func (f *fakeWatcher) Watch(ctx context.Context, changed func(cursor.State)) error {
	defer close(f.stopped)
	for {
		select {
		case <-ctx.Done():
			return nil
		case err := <-f.fail:
			return err
		case state := <-f.states:
			changed(state)
		}
	}
}

type cursorRecorder struct {
	lock        sync.Mutex
	messages    []protocol.Message
	positions   []protocol.AbsolutePointer
	controlFull bool
	pointerFull bool
}

func (r *cursorRecorder) sender(t *testing.T) cursorSender {
	return cursorSender{
		tell: func(message protocol.Message) error {
			r.lock.Lock()
			defer r.lock.Unlock()
			if r.controlFull {
				return errControlBacklog
			}
			r.messages = append(r.messages, message)
			return nil
		},
		move: func(data []byte) error {
			r.lock.Lock()
			defer r.lock.Unlock()
			if r.pointerFull {
				return errPointerBusy
			}
			packet, err := protocol.DecodePointer(data)
			must(t, err)
			r.positions = append(r.positions, packet.(protocol.AbsolutePointer))
			return nil
		},
	}
}

func (r *cursorRecorder) fill(control, pointer bool) {
	r.lock.Lock()
	defer r.lock.Unlock()
	r.controlFull, r.pointerFull = control, pointer
}

func (r *cursorRecorder) sentMessages() []protocol.Message {
	r.lock.Lock()
	defer r.lock.Unlock()
	return slices.Clone(r.messages)
}

func (r *cursorRecorder) sentPositions() []protocol.AbsolutePointer {
	r.lock.Lock()
	defer r.lock.Unlock()
	return slices.Clone(r.positions)
}

func isShowing(message protocol.Message, id int) bool {
	shown, ok := message.(protocol.Cursor)
	return ok && shown.Mode == protocol.CursorModeShape && *shown.ID == id
}

func TestShapesAreSentOnceUntilForgotten(t *testing.T) {
	recorder := &cursorRecorder{}
	sender := recorder.sender(t)
	shapes := make([]*cursor.Shape, protocol.MaxCursorShapes+1)
	for index := range shapes {
		shapes[index] = fakeShape(byte(index))
	}
	show := func(shape *cursor.Shape) []protocol.Message {
		recorder.messages = nil
		sender.follow(cursor.State{Shape: shape, DisplayWidth: 1440}, time.Now())
		return recorder.messages
	}
	for index, shape := range shapes[:protocol.MaxCursorShapes] {
		sent := show(shape)
		if len(sent) != 2 || sent[0].(protocol.CursorShape).ID != index+1 || !isShowing(sent[1], index+1) {
			t.Fatalf("shape %d was sent as %+v", index, sent)
		}
	}
	if sent := show(shapes[0]); len(sent) != 1 || !isShowing(sent[0], 1) {
		t.Fatalf("a remembered shape was sent as %+v", sent)
	}
	if sent := show(shapes[0]); len(sent) != 0 {
		t.Fatalf("an unchanged shape sent %+v", sent)
	}
	show(shapes[protocol.MaxCursorShapes])
	if sent := show(shapes[1]); len(sent) != 1 || !isShowing(sent[0], 2) {
		t.Fatalf("a remembered shape was sent as %+v", sent)
	}
	sent := show(shapes[0])
	if len(sent) != 2 || sent[0].(protocol.CursorShape).ID != protocol.MaxCursorShapes+2 {
		t.Fatalf("a forgotten shape was sent as %+v", sent)
	}
}

func TestResizedDisplayIsAnnounced(t *testing.T) {
	recorder := &cursorRecorder{}
	sender := recorder.sender(t)
	for _, width := range []float64{1440, 1440, 1920} {
		sender.follow(cursor.State{Shape: arrow, DisplayWidth: width}, time.Now())
	}
	if len(recorder.messages) != 3 {
		t.Fatalf("sent %+v", recorder.messages)
	}
	for index, width := range map[int]float64{1: 1440, 2: 1920} {
		if shown := recorder.messages[index]; !isShowing(shown, 1) || shown.(protocol.Cursor).DisplayWidth != width {
			t.Fatalf("message %d is %+v", index, shown)
		}
	}
}

func startFeed(t *testing.T, recorder *cursorRecorder, first cursor.State) *cursorFeed {
	t.Helper()
	feed := newCursorFeed(t.Context(), recorder.sender(t))
	feed.update(first)
	go feed.run(t.Context())
	return feed
}

func TestPositionsAreLimitedAndRepeated(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		recorder := &cursorRecorder{}
		feed := startFeed(t, recorder, cursor.State{Shape: arrow, DisplayWidth: 1440})
		for step := range 1000 {
			feed.update(cursor.State{Shape: arrow, X: float64(step) / 1000, DisplayWidth: 1440})
			time.Sleep(time.Millisecond)
		}
		synctest.Wait()
		if count := len(recorder.sentPositions()); count < 55 || count > 61 {
			t.Fatalf("sent %d positions in a second", count)
		}
		time.Sleep(positionInterval)
		synctest.Wait()
		last := recorder.sentPositions()[len(recorder.sentPositions())-1]
		if last.X != pointerUnits(0.999) {
			t.Fatalf("the final position is %d", last.X)
		}
		count := len(recorder.sentPositions())
		time.Sleep(2*positionRepeat + positionInterval)
		synctest.Wait()
		repeats := recorder.sentPositions()[count:]
		if len(repeats) != 2 || repeats[1].Position != last.Position || repeats[1].Sequence != last.Sequence+2 {
			t.Fatalf("repeated %+v after %+v", repeats, last)
		}
	})
}

func TestFullChannelsDropPositionsButNeverShapes(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		recorder := &cursorRecorder{controlFull: true, pointerFull: true}
		feed := startFeed(t, recorder, cursor.State{Shape: arrow, X: 0.1, DisplayWidth: 1440})
		time.Sleep(time.Second)
		synctest.Wait()
		if len(recorder.sentMessages()) != 0 || len(recorder.sentPositions()) != 0 {
			t.Fatal("something was sent through a full channel")
		}
		recorder.fill(false, true)
		time.Sleep(100 * time.Millisecond)
		synctest.Wait()
		if len(recorder.sentMessages()) != 2 || !isShowing(recorder.sentMessages()[1], 1) {
			t.Fatalf("the shape was lost, got %+v", recorder.sentMessages())
		}
		feed.update(cursor.State{Shape: arrow, X: 0.2, DisplayWidth: 1440})
		time.Sleep(100 * time.Millisecond)
		feed.update(cursor.State{Shape: arrow, X: 0.3, DisplayWidth: 1440})
		synctest.Wait()
		recorder.fill(false, false)
		time.Sleep(100 * time.Millisecond)
		synctest.Wait()
		if len(recorder.sentPositions()) != 1 || recorder.sentPositions()[0].X != pointerUnits(0.3) {
			t.Fatalf("sent stale positions %+v", recorder.sentPositions())
		}
	})
}

func TestHiddenCursorSendsNoPositions(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		recorder := &cursorRecorder{}
		startFeed(t, recorder, cursor.State{X: 0.4})
		time.Sleep(2 * time.Second)
		synctest.Wait()
		if len(recorder.sentMessages()) != 1 || recorder.sentMessages()[0] != (protocol.Cursor{Mode: protocol.CursorModeHidden}) {
			t.Fatalf("sent %+v", recorder.sentMessages())
		}
		if len(recorder.sentPositions()) != 0 {
			t.Fatal("sent a hidden position")
		}
	})
}

func TestUnusableShapeGivesUpTheCursor(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		recorder := &cursorRecorder{}
		huge := fakeShape(1)
		huge.PNG = append(huge.PNG, make([]byte, 40_000)...)
		feed := startFeed(t, recorder, cursor.State{Shape: huge, DisplayWidth: 1440})
		<-feed.lost
		if len(recorder.sentMessages()) != 0 {
			t.Fatalf("sent %+v", recorder.sentMessages())
		}
	})
}

func TestViewerDrawsTheCursor(t *testing.T) {
	h := startHost(t)
	v := h.newViewer(t, "user-1")
	v.cursor = protocol.CursorLocal
	v.grant.Permissions = []trust.Permission{trust.PermissionView}
	v.connect()
	shape := nextControl[protocol.CursorShape](v)
	want := shapeMessage(1, arrow)
	if shape != want {
		t.Fatalf("the shape is %+v", shape)
	}
	if shown := nextControl[protocol.Cursor](v); !isShowing(shown, 1) {
		t.Fatalf("shows %+v", shown)
	}
	if position := await(t, v.positions, "a position"); position.X != 32768 || position.Y != 16384 {
		t.Fatalf("the cursor is at %+v", position)
	}
	if !h.source(t, 0).config.HideCursor {
		t.Fatal("the cursor is still in the video")
	}
	watcher := h.watcher(t, 0)
	watcher.states <- cursor.State{Shape: beam, X: 1, Y: 1, DisplayWidth: 1440}
	nextControl[protocol.CursorShape](v)
	eventually(t, "the new position", func() bool {
		return await(t, v.positions, "a position").Position == protocol.Position{X: 65535, Y: 65535}
	})
	h.manager.Disconnect()
	await(t, watcher.stopped, "the watcher to stop")
}

func (v *testViewer) expectCursorInVideo(captures int) {
	v.t.Helper()
	v.awaitVideo()
	v.sendControl(protocol.Ping{ID: 3})
	for {
		message := await(v.t, v.control, "a control message")
		switch message.(type) {
		case protocol.Pong:
			if v.host.source(v.t, captures-1).config.HideCursor || v.host.captures() != captures {
				v.t.Fatal("the cursor is not in the video")
			}
			return
		case protocol.Cursor, protocol.CursorShape:
			v.t.Fatalf("got %+v", message)
		}
	}
}

func TestCursorStaysInTheVideo(t *testing.T) {
	for name, item := range map[string]struct {
		cursor  protocol.CursorPlacement
		prepare func(*testHost)
	}{
		"by default":            {"", func(*testHost) {}},
		"on request":            {protocol.CursorInVideo, func(*testHost) {}},
		"without a watcher":     {protocol.CursorLocal, func(h *testHost) { h.cursorErr = errors.ErrUnsupported }},
		"without a first state": {protocol.CursorLocal, func(h *testHost) { h.quietCursor = true }},
	} {
		t.Run(name, func(t *testing.T) {
			h := startHost(t)
			h.configure(item.prepare)
			v := h.newViewer(t, "user-1")
			v.cursor = item.cursor
			v.connect()
			v.expectCursorInVideo(1)
		})
	}
}

func TestLosingTheCursorPutsItBackInTheVideo(t *testing.T) {
	h := startHost(t)
	v := h.newViewer(t, "user-1")
	v.cursor = protocol.CursorLocal
	v.connect()
	v.awaitVideo()
	nextControl[protocol.CursorShape](v)
	nextControl[protocol.Cursor](v)
	h.watcher(t, 0).fail <- cursor.ErrUnavailable
	if shown := nextControl[protocol.Cursor](v); shown != (protocol.Cursor{Mode: protocol.CursorModeVideo}) {
		t.Fatalf("shows %+v", shown)
	}
	if !h.source(t, 0).isClosed() {
		t.Fatal("two sources are running")
	}
	for len(v.packets) > 0 {
		<-v.packets
	}
	v.expectCursorInVideo(2)
	second := h.source(t, 1)
	second.failed <- media.ErrUnavailable
	eventually(t, "the restarted capture to be watched", second.isClosed)
	if !slices.Contains(h.viewerNames(), "") {
		t.Fatal("the session is still open")
	}
}

func TestDeadConnectionReleasesInput(t *testing.T) {
	h := startHost(t)
	h.configure(func(h *testHost) { h.impatient = true })
	v := h.newViewer(t, "user-1")
	v.cursor = protocol.CursorLocal
	stopRelay := v.useRelay()
	v.connect()
	v.awaitVideo()
	injector := h.injector(t, 0)
	v.sendControl(protocol.Key{Code: "KeyA", Down: true})
	eventually(t, "a held key", func() bool { return injector.saw("key KeyA true") })
	stopRelay()
	eventually(t, "the key to be released", func() bool { return injector.saw("key KeyA false") })
	if injector.isClosed() {
		t.Fatal("the session ended before the connection could recover")
	}
	eventually(t, "the session to end", injector.isClosed)
	eventually(t, "the viewer to be gone", func() bool { return slices.Contains(h.viewerNames(), "") })
}
