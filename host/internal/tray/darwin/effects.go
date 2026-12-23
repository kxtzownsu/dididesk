//go:build darwin

package darwin

import (
	"strconv"

	"github.com/coinbaselarper/opendesk/host/internal/tray"
)

type effects struct {
	actions tray.Actions
	copy    func(text string)
	openURL func(url string)
}

func (e effects) perform(chosen command, payload string) {
	switch chosen {
	case commandPair:
		start(e.actions.Pair)
	case commandDisconnect:
		start(e.actions.Disconnect)
	case commandDismissRecoveryCode:
		start(e.actions.DismissRecoveryCode)
	case commandQuit:
		start(e.actions.Quit)
	case commandCopy:
		e.copy(payload)
	case commandOpenURL:
		e.openURL(payload)
	case commandSetStartAtLogin:
		if e.actions.SetStartAtLogin != nil {
			go e.actions.SetStartAtLogin(payload == strconv.FormatBool(true))
		}
	}
}

func start(action func()) {
	if action != nil {
		go action()
	}
}
