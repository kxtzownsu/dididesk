//go:build darwin

package darwin

import (
	"net/url"
	"unicode"
	"unicode/utf8"

	"github.com/coinbaselarper/opendesk/host/internal/tray"
)

type windows interface {
	askServer(address string)
	serverPending()
	serverFailed(message string)
	closeServer()
	showCode(code, address string, takeFocus bool)
	updateCode(code, address string)
	closeCode() bool
	showRecovery(code string, takeFocus bool)
	closeRecovery() bool
	release()
}

type guide struct {
	windows        windows
	askedForServer bool
	submitting     bool

	owesCode    bool
	staleCode   string
	restoreCode bool

	shownRecovery   string
	restoreRecovery bool
}

func newGuide(shown windows) *guide { return &guide{windows: shown, owesCode: true} }

func (g *guide) ask(address string) {
	g.askedForServer = true
	stillChecking := g.submitting
	g.windows.askServer(address)
	if stillChecking {
		g.windows.serverPending()
	}
}

func (g *guide) submit(state tray.State) bool {
	if g.submitting {
		return false
	}
	g.submitting, g.staleCode = true, state.PairingCode
	g.windows.serverPending()
	return true
}

func (g *guide) answered(err error) {
	g.submitting = false
	if err != nil {
		g.staleCode = ""
		g.windows.serverFailed(sentence(err))
		return
	}
	g.owesCode = true
	g.windows.closeServer()
}

func (g *guide) review(state tray.State) {
	g.reviewServer(state)
	g.reviewPairing(state)
	g.reviewRecovery(state)
}

func (g *guide) reviewServer(state tray.State) {
	switch {
	case state.NeedsServer:
		if !g.askedForServer {
			g.ask(state.Server)
		}
	case !state.CanChangeServer && !g.submitting:
		g.windows.closeServer()
	}
}

func (g *guide) reviewPairing(state tray.State) {
	if state.NeedsServer || state.Status != tray.StatusUnpaired {
		g.windows.closeCode()
		g.restoreCode = false
		return
	}
	if state.PairingCode == "" {
		if g.windows.closeCode() {
			g.restoreCode = true
		}
		return
	}
	address := pairingPage(state.Server)
	switch {
	case g.owesCode && state.PairingCode != g.staleCode:
		g.owesCode, g.restoreCode = false, false
		g.windows.showCode(state.PairingCode, address, true)
	case g.restoreCode:
		g.restoreCode = false
		g.windows.showCode(state.PairingCode, address, false)
	default:
		g.windows.updateCode(state.PairingCode, address)
	}
}

func (g *guide) reviewRecovery(state tray.State) {
	switch {
	case state.Status == tray.StatusConnected:
		if g.windows.closeRecovery() {
			g.restoreRecovery = true
		}
	case state.RecoveryCode == "":
		g.windows.closeRecovery()
		g.restoreRecovery = false
	case state.RecoveryCode != g.shownRecovery:
		g.shownRecovery, g.restoreRecovery = state.RecoveryCode, false
		g.windows.showRecovery(state.RecoveryCode, true)
	case g.restoreRecovery:
		g.restoreRecovery = false
		g.windows.showRecovery(state.RecoveryCode, false)
	}
}

func pairingPage(server string) string {
	page, err := url.JoinPath(server, "pair")
	if err != nil {
		return server
	}
	return page
}

func hostName(server string) string {
	address, err := url.Parse(server)
	if err != nil || address.Hostname() == "" {
		return printable(server)
	}
	return printable(address.Hostname())
}

func sentence(err error) string {
	text := printable(err.Error())
	first, size := utf8.DecodeRuneInString(text)
	if size == 0 {
		return "That address didn't work."
	}
	text = string(unicode.ToUpper(first)) + text[size:]
	if last, _ := utf8.DecodeLastRuneInString(text); unicode.IsPunct(last) {
		return text
	}
	return text + "."
}
