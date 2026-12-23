//go:build darwin

package darwin

import (
	"slices"
	"strconv"

	"github.com/lucideproxy/opendesk/host/internal/tray"
)

const (
	privacySettings         = "x-apple.systempreferences:com.apple.settings.PrivacySecurity.extension"
	screenRecordingSettings = privacySettings + "?Privacy_ScreenCapture"
	accessibilitySettings   = privacySettings + "?Privacy_Accessibility"
)

type confirmation struct{ question, detail, action string }

type effects struct {
	actions                tray.Actions
	copy                   func(text string)
	openURL                func(url string)
	confirm                func(confirmation) bool
	editServer             func()
	keepServer             func()
	submitServer           func(address string)
	showHome               func()
	showSettings           func()
	requestScreenRecording func()
	requestAccessibility   func()
}

func systemEffects() effects {
	return effects{
		copy:                   func(text string) { copyText(generalPasteboard, text) },
		openURL:                openURL,
		confirm:                confirmWithUser,
		requestScreenRecording: systemPermission(screenRecordingService, requestScreenRecording).request,
		requestAccessibility:   systemPermission(accessibilityService, requestAccessibility).request,
	}
}

func (e effects) perform(chosen command, payload string, state tray.State) {
	switch chosen {
	case commandPair:
		start(e.actions.Pair)
	case commandStartOver:
		e.startOver()
	case commandDisconnect:
		start(e.actions.Disconnect)
	case commandDismissRecoveryCode:
		start(e.actions.DismissRecoveryCode)
	case commandRenewRecoveryCode:
		e.renewRecoveryCode()
	case commandRemoveAccess:
		e.removeAccess(payload, state.Access)
	case commandDismissNotice:
		start(e.actions.DismissNotice)
	case commandAllowScreenRecording:
		e.requestScreenRecording()
		e.openURL(screenRecordingSettings)
	case commandAllowAccessibility:
		e.requestAccessibility()
		e.openURL(accessibilitySettings)
	case commandSetStartAtLogin:
		startWith(e.actions.SetStartAtLogin, payload == strconv.FormatBool(true))
	case commandSetVirtualMonitor:
		startWith(e.actions.SetVirtualMonitor, payload == strconv.FormatBool(true))
	case commandCopy:
		e.copy(payload)
	case commandAskServer:
		e.editServer()
	case commandCancelServer:
		e.keepServer()
	case commandSubmitServer:
		e.submitServer(payload)
	case commandOpenPage:
		e.openURL(payload)
	case commandShowHome:
		e.showHome()
	case commandShowSettings:
		e.showSettings()
	case commandQuit:
		start(e.actions.Quit)
	}
}

func (e effects) startOver() {
	if e.confirm(confirmation{
		question: "Start over on this Mac?",
		detail:   "The old pairing is erased. You enter your server and a new pairing code again.",
		action:   "Start Over",
	}) {
		start(e.actions.StartOver)
	}
}

func (e effects) renewRecoveryCode() {
	if e.confirm(confirmation{
		question: "Make a new recovery code?",
		detail:   "The old recovery code stops working. Save the new one when it appears.",
		action:   "Make New Code",
	}) {
		start(e.actions.RenewRecoveryCode)
	}
}

func (e effects) removeAccess(id string, list []tray.Access) {
	index := slices.IndexFunc(list, func(entry tray.Access) bool { return entry.ID == id })
	if index < 0 {
		return
	}
	if e.confirm(confirmation{
		question: "Remove access for “" + displayName(list[index].Name) + "”?",
		detail: "Fingerprint " + printable(list[index].Fingerprint) +
			". It will no longer be able to connect to this Mac.",
		action: "Remove Access",
	}) {
		startWith(e.actions.RemoveAccess, id)
	}
}

func start(action func()) {
	if action != nil {
		go action()
	}
}

func startWith[T any](action func(T), value T) {
	if action != nil {
		go action(value)
	}
}
