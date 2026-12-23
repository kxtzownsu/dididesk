//go:build darwin

package darwin

import (
	"errors"
	"strings"
	"testing"

	"github.com/coinbaselarper/opendesk/host/internal/tray"
)

func describes(t *testing.T, got string, want ...string) {
	t.Helper()
	for _, line := range want {
		if !strings.Contains("\n"+got+"\n", "\n"+line+"\n") {
			t.Errorf("window lacks %q:\n%s", line, got)
		}
	}
}

func pretendRunning(t *testing.T, target *Tray) {
	t.Helper()
	target.setRunning(true)
	t.Cleanup(func() { target.setRunning(false) })
}

func onPanels(t *testing.T, target *Tray, use func(panels)) {
	t.Helper()
	onMain(func() {
		built := newPanels(target.handle)
		defer built.release()
		use(built)
	})
}

func TestTheServerWindowKeepsWhatWasTypedWhenRefused(t *testing.T) {
	asked := make(chan string, 2)
	target := New()
	target.guide, target.answers = newGuide(&recordingWindows{}), make(chan error, 1)
	target.effects.actions.SetServer = func(address string) error {
		asked <- address
		return errors.New("unused")
	}
	pretendRunning(t, target)
	var empty, pending, refused string
	onPanels(t, target, func(built panels) {
		built.fillServer("")
		empty = describePanel(built.server)
		typeInto(built.server, "desk.exmaple")
		clickIn(built.server, "Connect")
		built.serverPending()
		pending = describePanel(built.server)
		built.serverFailed("That server didn't answer.")
		refused = describePanel(built.server)
	})

	describes(t, empty, "label Connect to your OpenDesk server", "field ",
		"button Not Now [escape]", "button Connect [return]")
	if !strings.Contains(empty, "https://desk.example.com") {
		t.Errorf("no example:\n%s", empty)
	}
	describes(t, pending, "field desk.exmaple", "label Connecting…", "button Connect [return] disabled")
	describes(t, refused, "field desk.exmaple", "label That server didn't answer.", "button Connect [return]")
	if address := receive(t, asked); address != "desk.exmaple" {
		t.Errorf("sent %q", address)
	}
}

func TestChangingTheServerStartsFromTheCurrentAddress(t *testing.T) {
	var got string
	onPanels(t, New(), func(built panels) {
		built.fillServer("https://desk.example.com")
		got = describePanel(built.server)
	})
	describes(t, got, "field https://desk.example.com")
}

func TestTheCodeWindowShowsWhereToEnterTheCodeAndCopiesIt(t *testing.T) {
	r := newRecorder()
	target := New()
	target.effects = r.effects()
	var first, copied, renewed string
	onPanels(t, target, func(built panels) {
		built.fillCode("ABCDE-FGHJK-MNPQR-STVWX", page)
		first = describePanel(built.code)
		clickIn(built.code, "Copy Code")
		copied = describePanel(built.code)
		built.fillCode("22222-22222-22222-22222", page)
		renewed = describePanel(built.code)
	})

	describes(t, first, "label Pair this Mac", "label "+page, "label ABCDE-FGHJK-MNPQR-STVWX",
		"button Copy Code [return]", "button Done [escape]")
	describes(t, copied, "button Copied [return]")
	describes(t, renewed, "label 22222-22222-22222-22222", "button Copy Code [return]")
	r.expect(t, "copy ABCDE-FGHJK-MNPQR-STVWX")
}

func TestTheRecoveryWindowExplainsCopiesAndRecordsThatItWasSaved(t *testing.T) {
	const code = "01234-56789-ABCDE-FGHJK-MNPQR-S"
	r := newRecorder()
	target := New()
	target.effects = r.effects()
	var got string
	onPanels(t, target, func(built panels) {
		built.fillRecovery(code)
		got = describePanel(built.recovery)
		clickIn(built.recovery, "Copy Code")
		clickIn(built.recovery, "I've Saved It")
	})

	describes(t, got, "label Save your recovery code", "label "+code,
		"button I've Saved It []", "button Copy Code [return]")
	for _, words := range []string{"another browser later, without anyone at this Mac", "shown only once", "Don't share it"} {
		if !strings.Contains(got, words) {
			t.Errorf("window does not say %q:\n%s", words, got)
		}
	}
	r.expect(t, "copy "+code, "saved")
}

func TestAnUnshownCodeWindowIsNotFilledByUpdates(t *testing.T) {
	var got string
	var closed bool
	onPanels(t, New(), func(built panels) {
		built.updateCode("SECRET", page)
		got = describePanel(built.code)
		closed = built.closeCode() || built.closeRecovery()
	})
	if strings.Contains(got, "SECRET") || closed {
		t.Errorf("closed=%v window %s", closed, got)
	}
}

func TestTextFieldsGetTheEditingShortcuts(t *testing.T) {
	var got string
	onPanels(t, New(), func(panels) { got = editShortcuts() })
	describes(t, got, "x cut:", "c copy:", "v paste:", "a selectAll:", "z undo:", "w performClose:")
}

func TestAnswersReachTheWindow(t *testing.T) {
	shown := &recordingWindows{}
	target := New()
	target.guide, target.answers = newGuide(shown), make(chan error, 1)
	target.surface = recordingSurface{make(chan []string, 1)}
	target.access = func() access { return allGranted }
	pretendRunning(t, target)
	target.Update(tray.State{NeedsServer: true, CanChangeServer: true})
	target.answers <- errors.New("no")
	target.render()
	if got := shown.take(); len(got) == 0 || got[0] != "failed No." {
		t.Errorf("calls %q", got)
	}
}
