package session

import (
	"errors"
	"math"
	"time"

	"github.com/coinbaselarper/opendesk/host/internal/cursor"
	"github.com/coinbaselarper/opendesk/host/internal/protocol"
)

const (
	positionInterval = time.Second / 60
	positionRepeat   = 500 * time.Millisecond
	cursorRetry      = 20 * time.Millisecond
)

var errPointerBusy = errors.New("the pointer channel can't keep up")

type sentShape struct {
	shape *cursor.Shape
	id    int
}

type cursorSender struct {
	tell func(protocol.Message) error
	move func([]byte) error

	shapes   []sentShape
	lastID   int
	mode     protocol.CursorMode
	shownID  int
	width    float64
	sequence uint32
	position protocol.Position
	triedAt  time.Time
}

func (s *cursorSender) follow(state cursor.State, now time.Time) time.Duration {
	if state.Shape == nil {
		if !s.show(protocol.CursorModeHidden, 0, 0) {
			return cursorRetry
		}
		return positionRepeat
	}
	id, known := s.introduce(state.Shape)
	if !known || !s.show(protocol.CursorModeShape, id, state.DisplayWidth) {
		return cursorRetry
	}
	return s.report(protocol.Position{X: pointerUnits(state.X), Y: pointerUnits(state.Y)}, now)
}

func (s *cursorSender) showVideo() bool { return s.show(protocol.CursorModeVideo, 0, 0) }

func (s *cursorSender) show(mode protocol.CursorMode, id int, width float64) bool {
	if s.mode == mode && s.shownID == id && s.width == width {
		return true
	}
	message := protocol.Cursor{Mode: mode}
	if mode == protocol.CursorModeShape {
		message.ID, message.DisplayWidth = &id, width
	}
	if s.tell(message) != nil {
		return false
	}
	s.mode, s.shownID, s.width = mode, id, width
	return true
}

func (s *cursorSender) introduce(shape *cursor.Shape) (id int, known bool) {
	for _, sent := range s.shapes {
		if sent.shape == shape {
			return sent.id, true
		}
	}
	if s.tell(shapeMessage(s.lastID+1, shape)) != nil {
		return 0, false
	}
	s.lastID++
	s.shapes = append(s.shapes, sentShape{shape: shape, id: s.lastID})
	if len(s.shapes) > protocol.MaxCursorShapes {
		s.shapes = s.shapes[1:]
	}
	return s.lastID, true
}

func (s *cursorSender) report(position protocol.Position, now time.Time) time.Duration {
	wait := positionRepeat
	if s.sequence == 0 || position != s.position {
		wait = positionInterval
	}
	if since := now.Sub(s.triedAt); since < wait {
		return wait - since
	}
	s.triedAt = now
	packet := protocol.AbsolutePointer{Sequence: s.sequence + 1, Position: position}
	if s.move(packet.Encode()) != nil {
		return positionInterval
	}
	s.sequence++
	s.position = position
	return positionRepeat
}

func shapeMessage(id int, shape *cursor.Shape) protocol.CursorShape {
	return protocol.CursorShape{
		ID: id, Width: shape.Width, Height: shape.Height, HotspotX: shape.HotspotX, HotspotY: shape.HotspotY,
		Image: protocol.EncodeCursorImage(shape.PNG),
	}
}

func canSend(shape *cursor.Shape) bool { return shapeMessage(0, shape).Usable() }

func pointerUnits(fraction float64) uint16 {
	return uint16(math.Round(min(max(fraction, 0), 1) * math.MaxUint16))
}
