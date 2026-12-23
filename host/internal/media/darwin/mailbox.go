//go:build darwin

package darwin

import "time"

type picture struct {
	surface    *surface
	capturedAt time.Time
}

type mailbox chan picture

func newMailbox() mailbox { return make(mailbox, 1) }

func (m mailbox) put(latest picture) {
	for {
		select {
		case m <- latest:
			return
		default:
			m.discard()
		}
	}
}

func (m mailbox) discard() {
	select {
	case outdated := <-m:
		outdated.surface.release()
	default:
	}
}
