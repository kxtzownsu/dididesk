//go:build darwin

package darwin

import (
	"strconv"

	"github.com/coinbaselarper/opendesk/host/internal/tray"
)

type command int

const (
	commandNone command = iota
	commandPair
	commandDisconnect
	commandDismissRecoveryCode
	commandRenewRecoveryCode
	commandRemoveAccess
	commandDismissNotice
	commandAllowScreenRecording
	commandAllowAccessibility
	commandSetStartAtLogin
	commandCopy
	commandAskServer
	commandQuit
)

const (
	lineWidth  = 60
	nameLength = 40
	dateLayout = "2 January 2006"
)

type item struct {
	title     string
	command   command
	payload   string
	checked   bool
	separator bool
	submenu   []item
}

func label(title string) item { return item{title: title} }

func paragraph(text string) []item {
	var items []item
	for _, line := range wrap(printable(text), lineWidth) {
		items = append(items, label(line))
	}
	return items
}

func join(sections ...[]item) []item {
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

func menu(state tray.State, granted access) []item {
	var hiddenCodes []item
	if state.Status == tray.StatusConnected && (state.PairingCode != "" || state.RecoveryCode != "") {
		hiddenCodes = paragraph("Codes are hidden while someone is connected.")
		state.PairingCode, state.RecoveryCode = "", ""
	}
	return join(
		noticeSection(state),
		statusSection(state),
		viewerSection(state),
		serverSection(state),
		hiddenCodes,
		pairingSection(state),
		recoverySection(state.RecoveryCode),
		screenRecordingSection(granted.screenRecording),
		accessibilitySection(granted.accessibility),
		paragraph(state.Problem),
		accessSection(state),
		applicationSection(state),
	)
}

func noticeSection(state tray.State) []item {
	items := paragraph(state.Notice)
	if items == nil || state.Status == tray.StatusConnected {
		return items
	}
	return append(items, item{title: "Dismiss Notice", command: commandDismissNotice})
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
		items = append(items, label(displayName(state.MachineName)))
	}
	return items
}

func viewerSection(state tray.State) []item {
	if state.Status != tray.StatusConnected {
		return nil
	}
	viewer := "Someone"
	if state.ViewerName != "" {
		viewer = displayName(state.ViewerName)
	}
	return []item{
		label(viewer + " is connected"),
		{title: "Disconnect", command: commandDisconnect},
	}
}

func serverSection(state tray.State) []item {
	switch {
	case state.NeedsServer:
		return []item{{title: "Set Server…", command: commandAskServer}}
	case state.CanChangeServer:
		return []item{{title: "Change Server…", command: commandAskServer}}
	case state.Server != "":
		return []item{label("Server: " + hostName(state.Server))}
	default:
		return nil
	}
}

func screenRecordingSection(granted bool) []item {
	if granted {
		return nil
	}
	items := paragraph("Screen Recording is off, so viewers can't see this screen.")
	items = append(items, item{title: "Open Screen Recording Settings…", command: commandAllowScreenRecording})
	return append(items, paragraph("After turning it on, quit and reopen OpenDesk.")...)
}

func accessibilitySection(granted bool) []item {
	if granted {
		return nil
	}
	items := paragraph("Accessibility is off, so viewers can't use the mouse or keyboard.")
	return append(items, item{title: "Open Accessibility Settings…", command: commandAllowAccessibility})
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
	if state.Status == tray.StatusUnpaired && !state.NeedsServer {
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

func accessSection(state tray.State) []item {
	var items []item
	var entries [][]item
	for _, entry := range state.Access {
		entries = append(entries, accessEntry(entry))
	}
	if entries != nil {
		items = append(items, item{title: "Who Has Access", submenu: join(entries...)})
	}
	if state.CanRenewRecoveryCode && state.Status != tray.StatusConnected {
		items = append(items, item{title: "New Recovery Code…", command: commandRenewRecoveryCode})
	}
	return items
}

func accessEntry(entry tray.Access) []item {
	items := []item{label(displayName(entry.Name)), label("Fingerprint: " + printable(entry.Fingerprint))}
	if !entry.AddedAt.IsZero() {
		items = append(items, label("Added "+entry.AddedAt.Local().Format(dateLayout)))
	}
	return append(items, item{title: "Remove Access…", command: commandRemoveAccess, payload: entry.ID})
}

func applicationSection(state tray.State) []item {
	var items []item
	if state.CanStartAtLogin {
		items = append(items, item{
			title:   "Start at Login",
			command: commandSetStartAtLogin,
			payload: strconv.FormatBool(!state.StartAtLogin),
			checked: state.StartAtLogin,
		})
	}
	return append(items, item{title: "Quit OpenDesk", command: commandQuit})
}
