//go:build darwin

package darwin

import (
	"slices"
	"strings"
	"testing"

	"github.com/coinbaselarper/opendesk/host/internal/tray"
)

func entries(items []item) []item {
	return slices.DeleteFunc(slices.Clone(items), func(entry item) bool { return entry.separator })
}

func find(items []item, title string) (item, bool) {
	index := slices.IndexFunc(items, func(entry item) bool { return entry.title == title })
	if index < 0 {
		return item{}, false
	}
	return items[index], true
}

func titles(items []item) []string {
	var all []string
	for _, entry := range items {
		all = append(all, entry.title)
	}
	return all
}

func TestReadyMenuIsStatusNameAndQuit(t *testing.T) {
	got := menu(tray.State{Status: tray.StatusReady, MachineName: "Studio Mac"})
	want := []item{
		{title: "OpenDesk: Ready"},
		{title: "Studio Mac"},
		{separator: true},
		{title: "Quit OpenDesk", command: commandQuit},
	}
	if !slices.Equal(got, want) {
		t.Errorf("menu %+v", got)
	}
}

func TestUnpairedMenuOffersPairingThenShowsTheCode(t *testing.T) {
	items := menu(tray.State{Status: tray.StatusUnpaired})
	if entry, found := find(items, "Pair This Mac…"); !found || entry.command != commandPair {
		t.Errorf("menu %v", titles(items))
	}

	code := "ABCDE-FGHJK-MNPQR-STVWX"
	items = menu(tray.State{Status: tray.StatusUnpaired, PairingCode: code})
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
	items := menu(tray.State{Status: tray.StatusReady, RecoveryCode: code})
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

func TestConnectedMenuNamesTheViewerAndOffersDisconnect(t *testing.T) {
	for viewer, line := range map[string]string{"Sam": "Sam is connected", "": "Someone is connected"} {
		items := menu(tray.State{Status: tray.StatusConnected, ViewerName: viewer})
		if _, found := find(items, line); !found {
			t.Errorf("menu %v", titles(items))
		}
		if entry, _ := find(items, "Disconnect"); entry.command != commandDisconnect {
			t.Errorf("menu %v", titles(items))
		}
	}
	items := menu(tray.State{Status: tray.StatusReady, ViewerName: "Sam"})
	if _, found := find(items, "Disconnect"); found {
		t.Error("disconnect offered while nobody is connected")
	}
}

func TestProblemIsWrappedAndLinksToBothSettingsPanes(t *testing.T) {
	problem := "Screen Recording is turned off for OpenDesk, so viewers would only see an empty picture until you allow it."
	items := entries(menu(tray.State{Status: tray.StatusReady, Problem: problem}))
	var lines []string
	for _, entry := range items[1 : len(items)-3] {
		if len(entry.title) > problemLineWidth {
			t.Errorf("line too long: %q", entry.title)
		}
		lines = append(lines, entry.title)
	}
	if len(lines) < 2 || strings.Join(lines, " ") != problem {
		t.Errorf("problem lines %q", lines)
	}
	for title, pane := range map[string]string{
		"Open Screen Recording Settings…": "Privacy_ScreenCapture",
		"Open Accessibility Settings…":    "Privacy_Accessibility",
	} {
		entry, _ := find(items, title)
		if entry.command != commandOpenURL || !strings.HasSuffix(entry.payload, pane) {
			t.Errorf("%s is %+v", title, entry)
		}
	}
}

func TestIconChangesWhileSomeoneIsConnected(t *testing.T) {
	ready := iconFor(tray.State{Status: tray.StatusReady})
	connected := iconFor(tray.State{Status: tray.StatusConnected})
	if ready.symbol == connected.symbol {
		t.Error("connected uses the idle symbol")
	}
	if iconFor(tray.State{Status: tray.StatusConnected, Problem: "x"}) != connected {
		t.Error("a problem hides that someone is connected")
	}
	if ready.dimmed || !iconFor(tray.State{Status: tray.StatusOffline}).dimmed {
		t.Error("only an idle host that cannot be reached is dimmed")
	}
}
