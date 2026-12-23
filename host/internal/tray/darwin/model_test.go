//go:build darwin

package darwin

import (
	"reflect"
	"slices"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/coinbaselarper/opendesk/host/internal/tray"
)

var allGranted = access{screenRecording: true, accessibility: true}

func find(items []item, title string) (item, bool) {
	index := slices.IndexFunc(items, func(entry item) bool { return entry.title == title })
	if index < 0 {
		return item{}, false
	}
	return items[index], true
}

func flatten(items []item) []item {
	var all []item
	for _, entry := range items {
		all = append(all, entry)
		all = append(all, flatten(entry.submenu)...)
	}
	return all
}

func titles(items []item) []string {
	var all []string
	for _, entry := range items {
		all = append(all, entry.title)
	}
	return all
}

func sentences(items []item) string {
	var lines []string
	for _, entry := range items {
		if entry.command == commandNone && !entry.separator {
			lines = append(lines, entry.title)
		}
	}
	return strings.Join(lines, " ")
}

func TestReadyMenuIsStatusNameAndQuit(t *testing.T) {
	got := menu(tray.State{Status: tray.StatusReady, MachineName: "Studio Mac"}, allGranted)
	want := []item{
		{title: "OpenDesk: Ready"},
		{title: "Studio Mac"},
		{separator: true},
		{title: "Quit OpenDesk", command: commandQuit},
	}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("menu %+v", got)
	}
}

func TestUnpairedMenuOffersPairingThenShowsTheCode(t *testing.T) {
	items := menu(tray.State{Status: tray.StatusUnpaired}, allGranted)
	if entry, found := find(items, "Pair This Mac…"); !found || entry.command != commandPair {
		t.Errorf("menu %v", titles(items))
	}

	code := "ABCDE-FGHJK-MNPQR-STVWX"
	items = menu(tray.State{Status: tray.StatusUnpaired, PairingCode: code}, allGranted)
	if _, found := find(items, "Pairing code: "+code); !found {
		t.Errorf("menu %v", titles(items))
	}
	if entry, _ := find(items, "Copy Pairing Code"); entry.command != commandCopy || entry.payload != code {
		t.Errorf("copy item %+v", entry)
	}
	if entry, _ := find(items, "Get a New Pairing Code"); entry.command != commandPair {
		t.Errorf("menu %v", titles(items))
	}
}

func TestRecoveryCodeCanBeCopiedAndDismissed(t *testing.T) {
	code := "0123456789ABCDEFGHJKMNPQRS"
	items := menu(tray.State{Status: tray.StatusReady, RecoveryCode: code}, allGranted)
	if entry, found := find(items, code); !found || entry.command != commandNone {
		t.Errorf("menu %v", titles(items))
	}
	if entry, _ := find(items, "Copy Recovery Code"); entry.command != commandCopy || entry.payload != code {
		t.Errorf("copy item %+v", entry)
	}
	if entry, _ := find(items, "I Saved It"); entry.command != commandDismissRecoveryCode {
		t.Errorf("menu %v", titles(items))
	}
}

func TestNoCodeAppearsWhileSomeoneIsConnected(t *testing.T) {
	const pairing, recovery = "PAIRING-CODE", "RECOVERY-CODE"
	const hidden = "Codes are hidden while someone is connected."
	for _, state := range []tray.State{
		{PairingCode: pairing},
		{RecoveryCode: recovery},
		{PairingCode: pairing, RecoveryCode: recovery, CanRenewRecoveryCode: true},
	} {
		state.Status = tray.StatusConnected
		items := menu(state, allGranted)
		for _, entry := range flatten(items) {
			text := entry.title + " " + entry.payload
			if strings.Contains(text, pairing) || strings.Contains(text, recovery) {
				t.Errorf("a connected viewer can read %+v", entry)
			}
			if entry.command == commandCopy || entry.command == commandDismissRecoveryCode {
				t.Errorf("a connected viewer is offered %q", entry.title)
			}
		}
		if _, found := find(items, hidden); !found {
			t.Errorf("menu %v", titles(items))
		}
	}
	if _, found := find(menu(tray.State{Status: tray.StatusConnected}, allGranted), hidden); found {
		t.Error("mentions codes when there are none")
	}
}

func TestNoticeLeadsTheMenuAndCanBeDismissed(t *testing.T) {
	notice := "A new device was enrolled with your recovery code: Someone’s Laptop, fingerprint AB12 CD34."
	items := menu(tray.State{Status: tray.StatusReady, Notice: notice}, allGranted)
	end := slices.IndexFunc(items, func(entry item) bool { return entry.command == commandDismissNotice })
	if end < 1 || sentences(items[:end]) != notice {
		t.Errorf("menu %v", titles(items))
	}
	if _, found := find(menu(tray.State{Status: tray.StatusReady}, allGranted), "Dismiss Notice"); found {
		t.Error("offers to dismiss nothing")
	}
}

func TestNoticeMarksTheMenuBarInEveryStatus(t *testing.T) {
	for _, status := range []tray.Status{
		tray.StatusUnpaired, tray.StatusOffline, tray.StatusReady, tray.StatusConnected,
	} {
		quiet := iconFor(tray.State{Status: status}, allGranted)
		loud := iconFor(tray.State{Status: status, Notice: "New pairing"}, allGranted)
		if quiet.title != "" || loud.title != "New access" || loud.dimmed {
			t.Errorf("status %d: %+v then %+v", status, quiet, loud)
		}
		if loud.asset != quiet.asset {
			t.Errorf("status %d: the notice hides the connection state", status)
		}
	}
}

func TestEveryoneWithAccessCanBeRemoved(t *testing.T) {
	added := time.Date(2026, time.December, 22, 12, 0, 0, 0, time.Local)
	items := menu(tray.State{Status: tray.StatusReady, Access: []tray.Access{
		{ID: "first", Name: "Sam’s Laptop", Fingerprint: "AB12 CD34", AddedAt: added},
		{ID: "second", Name: "lucide", Fingerprint: "EF56 7890"},
	}}, allGranted)
	entry, found := find(items, "Who Has Access")
	if !found {
		t.Fatalf("menu %v", titles(items))
	}
	want := []item{
		{title: "Sam’s Laptop"},
		{title: "Fingerprint: AB12 CD34"},
		{title: "Added 22 December 2026"},
		{title: "Remove Access…", command: commandRemoveAccess, payload: "first"},
		{separator: true},
		{title: "lucide"},
		{title: "Fingerprint: EF56 7890"},
		{title: "Remove Access…", command: commandRemoveAccess, payload: "second"},
	}
	if !reflect.DeepEqual(entry.submenu, want) {
		t.Errorf("submenu %+v", entry.submenu)
	}
	if _, found := find(menu(tray.State{}, allGranted), "Who Has Access"); found {
		t.Error("an empty list is shown")
	}
}

func TestNamesChosenByOthersCannotReshapeTheMenu(t *testing.T) {
	for name, want := range map[string]string{
		"line\none\r\ttwo":       "line one two",
		"abc\u202edcba\u2066":    "abcdcba",
		"  \u200f ":              "Unnamed",
		strings.Repeat("x", 100): strings.Repeat("x", nameLength-1) + "…",
		"Zoë 👩\u200d💻":           "Zoë 👩\u200d💻",
	} {
		if got := displayName(name); got != want {
			t.Errorf("%q shown as %q, want %q", name, got, want)
		}
	}
	items := menu(tray.State{
		Status: tray.StatusConnected, ViewerName: "a\u202eb", Notice: "new \u202edevice",
		Access: []tray.Access{{ID: "1", Name: "c\nd", Fingerprint: "e\u202ef"}},
	}, allGranted)
	for _, entry := range flatten(items) {
		if strings.ContainsAny(entry.title, "\n\u202e") {
			t.Errorf("unfiltered title %q", entry.title)
		}
	}
}

func TestANewRecoveryCodeIsOfferedOnlyWhenPossible(t *testing.T) {
	if _, found := find(menu(tray.State{Status: tray.StatusReady}, allGranted), "New Recovery Code…"); found {
		t.Error("offered although it cannot be renewed")
	}
	items := menu(tray.State{Status: tray.StatusReady, CanRenewRecoveryCode: true}, allGranted)
	if entry, _ := find(items, "New Recovery Code…"); entry.command != commandRenewRecoveryCode {
		t.Errorf("menu %v", titles(items))
	}
}

func TestProblemTextIsWrapped(t *testing.T) {
	problem := "The keychain is locked, so OpenDesk cannot read the identity of this machine until you unlock it."
	items := menu(tray.State{Status: tray.StatusOffline, Problem: problem}, allGranted)
	for _, entry := range items {
		if len(entry.title) > lineWidth {
			t.Errorf("line too long: %q", entry.title)
		}
	}
	if !strings.Contains(sentences(items), problem) {
		t.Errorf("menu %v", titles(items))
	}
}

func TestEachMissingPermissionIsNamedWithWhatStopsWorking(t *testing.T) {
	sections := []struct {
		missing             func(access) bool
		consequence, button string
		command             command
	}{
		{
			func(a access) bool { return !a.screenRecording },
			"Screen Recording is off, so viewers can't see this screen.",
			"Open Screen Recording Settings…", commandAllowScreenRecording,
		},
		{
			func(a access) bool { return !a.accessibility },
			"Accessibility is off, so viewers can't use the mouse or keyboard.",
			"Open Accessibility Settings…", commandAllowAccessibility,
		},
	}
	for _, granted := range []access{allGranted, {accessibility: true}, {screenRecording: true}, {}} {
		items := menu(tray.State{Status: tray.StatusReady}, granted)
		for _, section := range sections {
			missing := section.missing(granted)
			entry, found := find(items, section.button)
			if found != missing || strings.Contains(sentences(items), section.consequence) != missing {
				t.Errorf("%+v: menu %v", granted, titles(items))
			}
			if found && entry.command != section.command {
				t.Errorf("%+v: %+v", granted, entry)
			}
		}
	}
}

func TestTheServerCanBeSetChangedOrOnlyNamed(t *testing.T) {
	const address = "https://desk.example.com:8443"
	for _, test := range []struct {
		state tray.State
		want  item
	}{
		{tray.State{NeedsServer: true}, item{title: "Set Server…", command: commandAskServer}},
		{tray.State{NeedsServer: true, CanChangeServer: true}, item{title: "Set Server…", command: commandAskServer}},
		{tray.State{Server: address, CanChangeServer: true}, item{title: "Change Server…", command: commandAskServer}},
		{tray.State{Server: address}, item{title: "Server: desk.example.com"}},
	} {
		items := menu(test.state, allGranted)
		entry, found := find(items, test.want.title)
		if !found || !reflect.DeepEqual(entry, test.want) {
			t.Errorf("%+v: menu %v", test.state, titles(items))
		}
	}
	for _, entry := range menu(tray.State{Status: tray.StatusReady}, allGranted) {
		if strings.Contains(entry.title, "Server") {
			t.Errorf("mentions a server that is unknown: %q", entry.title)
		}
	}
	if _, found := find(menu(tray.State{NeedsServer: true}, allGranted), "Pair This Mac…"); found {
		t.Error("offers to pair without a server")
	}
}

func TestFirstRunReadsServerThenCodeThenPermissions(t *testing.T) {
	items := titles(menu(tray.State{
		Server: "https://desk.example.com", CanChangeServer: true, PairingCode: "CODE",
	}, access{}))
	last := -1
	for _, title := range []string{
		"Change Server…", "Pairing code: CODE", "Open Screen Recording Settings…", "Open Accessibility Settings…",
	} {
		index := slices.Index(items, title)
		if index <= last {
			t.Fatalf("%q is out of order in %q", title, items)
		}
		last = index
	}
}

func TestStartAtLoginAppearsOnlyWhenPossible(t *testing.T) {
	items := menu(tray.State{Status: tray.StatusReady, StartAtLogin: true}, allGranted)
	if _, found := find(items, "Start at Login"); found {
		t.Error("offered although the host cannot register itself")
	}
	for _, enabled := range []bool{true, false} {
		state := tray.State{Status: tray.StatusReady, CanStartAtLogin: true, StartAtLogin: enabled}
		entry, _ := find(menu(state, allGranted), "Start at Login")
		want := item{
			title:   "Start at Login",
			command: commandSetStartAtLogin,
			payload: strconv.FormatBool(!enabled),
			checked: enabled,
		}
		if !reflect.DeepEqual(entry, want) {
			t.Errorf("item %+v, want %+v", entry, want)
		}
	}
}

func TestIconChangesWhileSomeoneIsConnected(t *testing.T) {
	ready := iconFor(tray.State{Status: tray.StatusReady}, allGranted)
	connected := iconFor(tray.State{Status: tray.StatusConnected}, allGranted)
	if ready.symbol == connected.symbol || ready.asset == connected.asset {
		t.Error("connected uses the idle picture")
	}
	if iconFor(tray.State{Status: tray.StatusConnected, Problem: "x"}, access{}) != connected {
		t.Error("a problem hides that someone is connected")
	}
	if iconFor(tray.State{Status: tray.StatusReady}, access{accessibility: true}).symbol == ready.symbol {
		t.Error("a missing permission looks like all is well")
	}
	if ready.dimmed || !iconFor(tray.State{Status: tray.StatusOffline}, allGranted).dimmed {
		t.Error("only an idle host that cannot be reached is dimmed")
	}
}

func TestAViewerCannotDismissTheNoticeOrRenewTheRecoveryCode(t *testing.T) {
	items := menu(tray.State{
		Status:               tray.StatusConnected,
		Notice:               "New access",
		CanRenewRecoveryCode: true,
		Access:               []tray.Access{{ID: "one", Name: "Browser"}},
	}, allGranted)
	if items[0].title != "New access" {
		t.Errorf("the menu starts with %q", items[0].title)
	}
	for _, title := range []string{"Dismiss Notice", "New Recovery Code…"} {
		if _, found := find(items, title); found {
			t.Errorf("%q is offered while someone is connected", title)
		}
	}
	if _, found := find(items, "Who Has Access"); !found {
		t.Error("access can't be removed while someone is connected")
	}
}
