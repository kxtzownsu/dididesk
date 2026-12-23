//go:build darwin

package darwin

import (
	"slices"
	"strconv"
	"strings"
	"testing"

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

func titles(items []item) []string {
	var all []string
	for _, entry := range items {
		all = append(all, entry.title)
	}
	return all
}

func TestReadyMenuIsStatusNameAndQuit(t *testing.T) {
	got := menu(tray.State{Status: tray.StatusReady, MachineName: "Studio Mac"}, allGranted)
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

func TestConnectedMenuNamesTheViewerAndOffersDisconnect(t *testing.T) {
	for viewer, line := range map[string]string{"Sam": "Sam is connected", "": "Someone is connected"} {
		items := menu(tray.State{Status: tray.StatusConnected, ViewerName: viewer}, allGranted)
		if _, found := find(items, line); !found {
			t.Errorf("menu %v", titles(items))
		}
		if entry, _ := find(items, "Disconnect"); entry.command != commandDisconnect {
			t.Errorf("menu %v", titles(items))
		}
	}
	items := menu(tray.State{Status: tray.StatusReady, ViewerName: "Sam"}, allGranted)
	if _, found := find(items, "Disconnect"); found {
		t.Error("disconnect offered while nobody is connected")
	}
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

func TestProblemTextIsWrapped(t *testing.T) {
	problem := "The keychain is locked, so OpenDesk cannot read the identity of this machine until you unlock it."
	items := menu(tray.State{Status: tray.StatusOffline, Problem: problem}, allGranted)
	for _, entry := range items {
		if len(entry.title) > lineWidth {
			t.Errorf("line too long: %q", entry.title)
		}
		if entry.command == commandOpenURL {
			t.Errorf("unrelated settings offered: %+v", entry)
		}
	}
	if !strings.Contains(sentences(items), problem) {
		t.Errorf("menu %v", titles(items))
	}
}

func TestEachMissingPermissionIsNamedAndOpensItsPane(t *testing.T) {
	recording := struct{ consequence, button, pane string }{
		"Screen Recording is off, so viewers can't see this screen.",
		"Open Screen Recording Settings…", screenRecordingSettings,
	}
	control := struct{ consequence, button, pane string }{
		"Accessibility is off, so viewers can't use the mouse or keyboard.",
		"Open Accessibility Settings…", accessibilitySettings,
	}
	for name, test := range map[string]struct {
		granted                   access
		showRecording, showAccess bool
	}{
		"both granted":    {allGranted, false, false},
		"no recording":    {access{accessibility: true}, true, false},
		"no control":      {access{screenRecording: true}, false, true},
		"neither granted": {access{}, true, true},
	} {
		items := menu(tray.State{Status: tray.StatusReady}, test.granted)
		for _, section := range []struct {
			shown                     bool
			consequence, button, pane string
		}{
			{test.showRecording, recording.consequence, recording.button, recording.pane},
			{test.showAccess, control.consequence, control.button, control.pane},
		} {
			entry, found := find(items, section.button)
			if found != section.shown || strings.Contains(sentences(items), section.consequence) != section.shown {
				t.Errorf("%s: menu %v", name, titles(items))
			}
			if found && (entry.command != commandOpenURL || entry.payload != section.pane) {
				t.Errorf("%s: %+v", name, entry)
			}
		}
	}
}

func TestSettingsPanesAreThePrivacyAnchors(t *testing.T) {
	const base = "x-apple.systempreferences:com.apple.settings.PrivacySecurity.extension?"
	if screenRecordingSettings != base+"Privacy_ScreenCapture" || accessibilitySettings != base+"Privacy_Accessibility" {
		t.Errorf("%s, %s", screenRecordingSettings, accessibilitySettings)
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
		if entry != want {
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
