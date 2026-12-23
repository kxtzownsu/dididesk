//go:build darwin

package darwin

import (
	"errors"
	"slices"
	"testing"

	"github.com/coinbaselarper/opendesk/host/internal/tray"
)

type recordingWindows struct {
	calls        []string
	live         chan string
	onAsk        func()
	codeOpen     bool
	recoveryOpen bool
}

func (w *recordingWindows) record(call string) {
	if w.live != nil {
		w.live <- call
		return
	}
	w.calls = append(w.calls, call)
}

func (w *recordingWindows) askServer(address string) {
	w.record("ask server " + address)
	if w.onAsk != nil {
		w.onAsk()
	}
}

func (w *recordingWindows) serverPending()              { w.record("pending") }
func (w *recordingWindows) serverFailed(message string) { w.record("failed " + message) }
func (w *recordingWindows) closeServer()                { w.record("close server") }
func (w *recordingWindows) release()                    { w.record("release") }

func focus(takeFocus bool) string {
	if takeFocus {
		return "show "
	}
	return "restore "
}

func (w *recordingWindows) showCode(code, address string, takeFocus bool) {
	w.codeOpen = true
	w.record(focus(takeFocus) + code + " " + address)
}

func (w *recordingWindows) updateCode(code, address string) {
	if w.codeOpen {
		w.record("update " + code + " " + address)
	}
}

func (w *recordingWindows) closeCode() bool {
	wasOpen := w.codeOpen
	w.codeOpen = false
	if wasOpen {
		w.record("close code")
	}
	return wasOpen
}

func (w *recordingWindows) showRecovery(code string, takeFocus bool) {
	w.recoveryOpen = true
	w.record(focus(takeFocus) + "recovery " + code)
}

func (w *recordingWindows) closeRecovery() bool {
	wasOpen := w.recoveryOpen
	w.recoveryOpen = false
	if wasOpen {
		w.record("close recovery")
	}
	return wasOpen
}

func (w *recordingWindows) take() []string {
	calls := w.calls
	w.calls = nil
	return calls
}

func expectCalls(t *testing.T, shown *recordingWindows, want ...string) {
	t.Helper()
	if got := shown.take(); !slices.Equal(got, want) {
		t.Errorf("window calls %q, want %q", got, want)
	}
}

const (
	server = "https://desk.example.com"
	page   = server + "/pair"
)

func unpaired(code string) tray.State {
	return tray.State{Server: server, CanChangeServer: true, PairingCode: code}
}

func TestTheServerIsAskedForOnceAndAgainOnlyFromTheMenu(t *testing.T) {
	shown := &recordingWindows{}
	g := newGuide(shown)
	needs := tray.State{NeedsServer: true, CanChangeServer: true}

	g.review(needs)
	expectCalls(t, shown, "ask server ")
	g.review(needs)
	g.review(unpaired(""))
	g.review(needs)
	expectCalls(t, shown)
	g.ask(server)
	expectCalls(t, shown, "ask server "+server)
}

func TestTheFirstPairingCodeIsShownAndRenewalsUpdateIt(t *testing.T) {
	shown := &recordingWindows{}
	g := newGuide(shown)

	g.review(unpaired(""))
	expectCalls(t, shown)
	g.review(unpaired("ONE"))
	expectCalls(t, shown, "show ONE "+page)
	g.review(unpaired("TWO"))
	expectCalls(t, shown, "update TWO "+page)
}

func TestTheCodeWindowClosesWithItsCodeAndReturnsQuietly(t *testing.T) {
	shown := &recordingWindows{}
	g := newGuide(shown)
	g.review(unpaired("ONE"))
	shown.take()

	g.review(unpaired(""))
	expectCalls(t, shown, "close code")
	g.review(unpaired("TWO"))
	expectCalls(t, shown, "restore TWO "+page)

	shown.codeOpen = false
	g.review(unpaired(""))
	g.review(unpaired("THREE"))
	expectCalls(t, shown)
}

func TestTheCodeWindowStaysGoneOncePairingSucceeds(t *testing.T) {
	for name, state := range map[string]tray.State{
		"ready":     {Status: tray.StatusReady},
		"offline":   {Status: tray.StatusOffline},
		"connected": {Status: tray.StatusConnected, PairingCode: "ONE"},
	} {
		shown := &recordingWindows{}
		g := newGuide(shown)
		g.review(unpaired("ONE"))
		shown.take()
		state.CanChangeServer = true
		g.review(state)
		if got := shown.take(); !slices.Equal(got, []string{"close code"}) {
			t.Errorf("%s: %q", name, got)
		}
		g.review(unpaired("TWO"))
		if got := shown.take(); len(got) != 0 {
			t.Errorf("%s: came back: %q", name, got)
		}
	}
}

func paired(status tray.Status, recovery string) tray.State {
	return tray.State{Status: status, Server: server, RecoveryCode: recovery}
}

func TestANewRecoveryCodeGetsItsOwnWindow(t *testing.T) {
	shown := &recordingWindows{}
	g := newGuide(shown)
	g.review(paired(tray.StatusReady, "SAVE-ME"))
	expectCalls(t, shown, "close server", "show recovery SAVE-ME")
	g.review(paired(tray.StatusOffline, "SAVE-ME"))
	expectCalls(t, shown, "close server")
	g.review(paired(tray.StatusReady, ""))
	expectCalls(t, shown, "close server", "close recovery")
	g.review(paired(tray.StatusReady, "RENEWED"))
	expectCalls(t, shown, "close server", "show recovery RENEWED")
}

func TestTheRecoveryWindowHidesFromAViewerAndReturnsAfterwards(t *testing.T) {
	for name, hidden := range map[string]string{"code withheld": "", "code sent anyway": "SAVE-ME"} {
		shown := &recordingWindows{}
		g := newGuide(shown)
		g.review(paired(tray.StatusReady, "SAVE-ME"))
		shown.take()

		g.review(paired(tray.StatusConnected, hidden))
		g.review(paired(tray.StatusConnected, hidden))
		g.review(paired(tray.StatusReady, "SAVE-ME"))
		want := []string{"close server", "close recovery", "close server", "close server", "restore recovery SAVE-ME"}
		if got := shown.take(); !slices.Equal(got, want) {
			t.Errorf("%s: %q", name, got)
		}
	}
}

func TestAClosedRecoveryWindowStaysClosedAfterAViewerLeaves(t *testing.T) {
	shown := &recordingWindows{}
	g := newGuide(shown)
	g.review(paired(tray.StatusReady, "SAVE-ME"))
	shown.recoveryOpen = false
	shown.take()

	g.review(paired(tray.StatusConnected, ""))
	g.review(paired(tray.StatusReady, "SAVE-ME"))
	expectCalls(t, shown, "close server", "close server")
}

func TestARecoveryCodeMadeWhileSomeoneIsConnectedWaits(t *testing.T) {
	shown := &recordingWindows{}
	g := newGuide(shown)
	g.review(paired(tray.StatusConnected, "SAVE-ME"))
	expectCalls(t, shown, "close server")
	g.review(paired(tray.StatusReady, "SAVE-ME"))
	expectCalls(t, shown, "close server", "show recovery SAVE-ME")
}

func TestAnAcceptedAddressBringsUpTheNewCode(t *testing.T) {
	shown := &recordingWindows{}
	g := newGuide(shown)
	g.review(unpaired("OLD"))
	shown.codeOpen = false
	shown.take()

	if !g.submit(unpaired("OLD")) || g.submit(unpaired("OLD")) {
		t.Fatal("an address can be sent once at a time")
	}
	expectCalls(t, shown, "pending")
	g.answered(nil)
	g.review(unpaired("OLD"))
	expectCalls(t, shown, "close server")
	g.review(unpaired("NEW"))
	expectCalls(t, shown, "show NEW "+page)
}

func TestReopeningDuringACheckShowsThatItIsStillRunning(t *testing.T) {
	shown := &recordingWindows{}
	g := newGuide(shown)
	g.submit(tray.State{NeedsServer: true})
	shown.take()
	g.ask(server)
	expectCalls(t, shown, "ask server "+server, "pending")
}

func TestARefusedAddressStaysInTheWindow(t *testing.T) {
	shown := &recordingWindows{}
	g := newGuide(shown)
	g.submit(tray.State{NeedsServer: true})
	g.review(tray.State{Status: tray.StatusReady})
	if slices.Contains(shown.take(), "close server") {
		t.Error("closed the window while the address was being checked")
	}
	g.answered(errors.New("plain http works only for this computer"))
	expectCalls(t, shown, "failed Plain http works only for this computer.")
	if !g.submit(tray.State{NeedsServer: true}) {
		t.Error("cannot try again")
	}
}

func TestTheServerWindowClosesWhenTheServerCanNoLongerChange(t *testing.T) {
	shown := &recordingWindows{}
	g := newGuide(shown)
	g.review(tray.State{Status: tray.StatusReady, Server: server})
	expectCalls(t, shown, "close server")
}

func TestPairingPageAndHostName(t *testing.T) {
	for address, want := range map[string]string{
		"https://desk.example.com":     "https://desk.example.com/pair",
		"https://desk.example.com/":    "https://desk.example.com/pair",
		"http://localhost:8787":        "http://localhost:8787/pair",
		"https://example.com/opendesk": "https://example.com/opendesk/pair",
	} {
		if got := pairingPage(address); got != want {
			t.Errorf("%s: %s", address, got)
		}
	}
	if got := hostName("https://desk.example.com:8443/x"); got != "desk.example.com" {
		t.Errorf("host %q", got)
	}
}
