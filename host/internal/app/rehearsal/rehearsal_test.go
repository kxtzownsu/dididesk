package rehearsal

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"image/png"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/coinbaselarper/opendesk/host/internal/cursor"
	"github.com/coinbaselarper/opendesk/host/internal/input"
	"github.com/coinbaselarper/opendesk/host/internal/protocol"
)

func must(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}

func TestInputIsLoggedAndMovesTheCursor(t *testing.T) {
	stage, path := NewStage(), filepath.Join(t.TempDir(), "input.jsonl")
	injector, err := stage.Injector(path)
	must(t, err)
	states := make(chan cursor.State, 16)
	ctx, stop := context.WithCancel(t.Context())
	done := make(chan error, 1)
	go func() { done <- stage.Cursor().Watch(ctx, func(state cursor.State) { states <- state }) }()
	next := func() cursor.State {
		t.Helper()
		select {
		case state := <-states:
			return state
		case <-time.After(5 * time.Second):
			t.Fatal("the cursor did not change")
			panic("unreachable")
		}
	}
	first := next()
	if first.X != 0.5 || first.Y != 0.5 || first.DisplayWidth != displayWidth {
		t.Fatalf("starts at %+v", first)
	}
	must(t, injector.MoveTo(0.25, 1))
	if state := next(); state.X != 0.25 || state.Y != 1 || state.Shape != first.Shape {
		t.Fatalf("moved to %+v", state)
	}
	must(t, injector.MoveBy(-displayWidth, -displayHeight/2))
	if state := next(); state.X != 0 || state.Y != 0.5 {
		t.Fatalf("moved to %+v", state)
	}
	must(t, injector.Button(input.ButtonLeft, true))
	pressed := next()
	if pressed.Shape == first.Shape {
		t.Fatal("a press did not change the shape")
	}
	must(t, injector.Button(input.ButtonLeft, false))
	must(t, injector.Button(input.ButtonLeft, true))
	if state := next(); state.Shape != first.Shape {
		t.Fatal("the first shape did not come back")
	}
	for _, shape := range []*cursor.Shape{first.Shape, pressed.Shape} {
		message := protocol.CursorShape{
			Width: shape.Width, Height: shape.Height, HotspotX: shape.HotspotX, HotspotY: shape.HotspotY,
			Image: protocol.EncodeCursorImage(shape.PNG),
		}
		if _, err := png.Decode(bytes.NewReader(shape.PNG)); err != nil || !message.Usable() {
			t.Fatalf("a shape can't be sent: %v", err)
		}
	}
	stop()
	must(t, <-done)

	must(t, injector.Wheel(1.5, -2))
	must(t, injector.Key("KeyA", true))
	must(t, injector.Close())
	events := readEvents(t, path)
	if len(events) != 8 {
		t.Fatalf("logged %d events", len(events))
	}
	if move := events[0]; move.Type != "move" || *move.X != 0.25 || *move.Y != 1 || move.Time == 0 {
		t.Fatalf("logged %+v", move)
	}
	if key := events[6]; key.Type != "key" || key.Code != "KeyA" || !*key.Down {
		t.Fatalf("logged %+v", key)
	}
	if events[7].Type != "close" {
		t.Fatalf("ended with %+v", events[7])
	}
}

func readEvents(t *testing.T, path string) []Event {
	t.Helper()
	file, err := os.Open(path)
	must(t, err)
	defer func() { must(t, file.Close()) }()
	var events []Event
	lines := bufio.NewScanner(file)
	for lines.Scan() {
		var event Event
		must(t, json.Unmarshal(lines.Bytes(), &event))
		events = append(events, event)
	}
	must(t, lines.Err())
	return events
}
