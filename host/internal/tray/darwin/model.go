//go:build darwin

package darwin

import (
	"strings"
	"unicode/utf8"

	"github.com/coinbaselarper/opendesk/host/internal/tray"
)

type command int

const (
	commandNone command = iota
	commandPair
	commandDisconnect
	commandDismissRecoveryCode
	commandQuit
	commandCopy
	commandOpenURL
)

const (
	screenRecordingSettings = "x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture"
	accessibilitySettings   = "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility"
	problemLineWidth        = 60
)

type item struct {
	title     string
	command   command
	payload   string
	separator bool
}

type icon struct {
	symbol      string
	description string
	dimmed      bool
}

func label(title string) item { return item{title: title} }

func menu(state tray.State) []item {
	sections := [][]item{
		statusSection(state),
		viewerSection(state),
		problemSection(state.Problem),
		pairingSection(state),
		recoverySection(state.RecoveryCode),
		{{title: "Quit OpenDesk", command: commandQuit}},
	}
	var items []item
	for _, section := range sections {
		if len(section) == 0 {
			continue
		}
		if len(items) > 0 {
			items = append(items, item{separator: true})
		}
		items = append(items, section...)
	}
	return items
}

func statusText(status tray.Status) string {
	switch status {
	case tray.StatusUnpaired:
		return "Not paired"
	case tray.StatusOffline:
		return "Offline"
	case tray.StatusReady:
		return "Ready"
	case tray.StatusConnected:
		return "Connected"
	default:
		return "Unknown status"
	}
}

func statusSection(state tray.State) []item {
	items := []item{label("OpenDesk: " + statusText(state.Status))}
	if state.MachineName != "" {
		items = append(items, label(state.MachineName))
	}
	return items
}

func viewerSection(state tray.State) []item {
	if state.Status != tray.StatusConnected {
		return nil
	}
	viewer := state.ViewerName
	if viewer == "" {
		viewer = "Someone"
	}
	return []item{
		label(viewer + " is connected"),
		{title: "Disconnect", command: commandDisconnect},
	}
}

func problemSection(problem string) []item {
	if problem == "" {
		return nil
	}
	var items []item
	for _, line := range wrap(problem, problemLineWidth) {
		items = append(items, label(line))
	}
	return append(items,
		item{title: "Open Screen Recording Settings…", command: commandOpenURL, payload: screenRecordingSettings},
		item{title: "Open Accessibility Settings…", command: commandOpenURL, payload: accessibilitySettings},
	)
}

func pairingSection(state tray.State) []item {
	var items []item
	pairTitle := "Pair This Mac…"
	if state.PairingCode != "" {
		items = append(items,
			label("Pairing code: "+state.PairingCode),
			item{title: "Copy Pairing Code", command: commandCopy, payload: state.PairingCode},
		)
		pairTitle = "Get a New Pairing Code"
	}
	if state.Status == tray.StatusUnpaired {
		items = append(items, item{title: pairTitle, command: commandPair})
	}
	return items
}

func recoverySection(code string) []item {
	if code == "" {
		return nil
	}
	return []item{
		label("Recovery code, shown only until you save it:"),
		label(code),
		{title: "Copy Recovery Code", command: commandCopy, payload: code},
		{title: "I Saved It", command: commandDismissRecoveryCode},
	}
}

func wrap(text string, width int) []string {
	var lines []string
	var line string
	for _, word := range strings.Fields(text) {
		switch {
		case line == "":
			line = word
		case utf8.RuneCountInString(line)+1+utf8.RuneCountInString(word) <= width:
			line += " " + word
		default:
			lines = append(lines, line)
			line = word
		}
	}
	if line != "" {
		lines = append(lines, line)
	}
	return lines
}

func iconFor(state tray.State) icon {
	switch {
	case state.Status == tray.StatusConnected:
		return icon{symbol: "eye.circle.fill", description: "OpenDesk, someone is connected"}
	case state.Problem != "":
		return icon{symbol: "exclamationmark.triangle", description: "OpenDesk needs attention"}
	default:
		return icon{
			symbol:      "display",
			description: "OpenDesk, " + statusText(state.Status),
			dimmed:      state.Status != tray.StatusReady,
		}
	}
}
