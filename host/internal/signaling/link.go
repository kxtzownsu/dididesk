package signaling

import (
	"context"
	"errors"
	"time"

	"github.com/coder/websocket"
)

const (
	writeTimeout = 10 * time.Second
	flushTimeout = time.Second
	pingText     = "ping"
	pongText     = "pong"
)

var errNoPong = errors.New("the server stopped answering pings")

type link struct {
	conn   *websocket.Conn
	timing Timing
	outbox chan []byte
	pong   chan struct{}
}

func newLink(conn *websocket.Conn, timing Timing) *link {
	return &link{conn: conn, timing: timing, outbox: make(chan []byte, outboxSize), pong: make(chan struct{}, 1)}
}

func (l *link) run(ctx context.Context, receive func([]byte)) error {
	reading, stopReading := context.WithCancelCause(context.WithoutCancel(ctx))
	finished := make(chan struct{})
	go func() {
		defer close(finished)
		stopReading(l.write(ctx, reading, stopReading))
	}()
	err := l.read(reading, receive)
	if cause := context.Cause(reading); cause != nil {
		err = cause
	}
	stopReading(err)
	<-finished
	_ = l.conn.CloseNow()
	return err
}

func (l *link) read(ctx context.Context, receive func([]byte)) error {
	for {
		kind, data, err := l.conn.Read(ctx)
		if err != nil {
			return describeClose(err)
		}
		if kind != websocket.MessageText {
			continue
		}
		if string(data) == pongText {
			select {
			case l.pong <- struct{}{}:
			default:
			}
			continue
		}
		receive(data)
	}
}

func (l *link) write(ctx, reading context.Context, stopReading context.CancelCauseFunc) error {
	ping := time.NewTicker(l.timing.PingInterval)
	defer ping.Stop()
	var overdue <-chan time.Time
	for {
		select {
		case <-reading.Done():
			return nil
		case <-ctx.Done():
			deadline := time.AfterFunc(flushTimeout, func() { stopReading(ctx.Err()) })
			defer deadline.Stop()
			return l.flush(reading, ctx.Err())
		case <-overdue:
			return errNoPong
		case <-l.pong:
			overdue = nil
		case <-ping.C:
			if err := l.send(reading, []byte(pingText), writeTimeout); err != nil {
				return err
			}
			if overdue == nil {
				overdue = time.After(l.timing.PongDeadline)
			}
		case data := <-l.outbox:
			if err := l.send(reading, data, writeTimeout); err != nil {
				return err
			}
		}
	}
}

func (l *link) flush(reading context.Context, reason error) error {
	for {
		select {
		case data := <-l.outbox:
			if err := l.send(reading, data, flushTimeout); err != nil {
				return errors.Join(reason, err)
			}
		default:
			return errors.Join(reason, l.conn.Close(websocket.StatusGoingAway, "host stopped"))
		}
	}
}

func (l *link) send(ctx context.Context, data []byte, timeout time.Duration) error {
	ctx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	return l.conn.Write(ctx, websocket.MessageText, data)
}
