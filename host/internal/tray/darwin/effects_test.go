//go:build darwin

package darwin

import (
	"slices"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/coinbaselarper/opendesk/host/internal/tray"
)

type recorder struct {
	events chan string
	asked  []confirmation
	answer bool
}

func newRecorder() *recorder { return &recorder{events: make(chan string, 32), answer: true} }

func (r *recorder) effects() effects {
	record := func(name string) func() { return func() { r.events <- name } }
	return effects{
		actions: tray.Actions{
			Pair:                record("pair"),
			Disconnect:          record("disconnect"),
			DismissRecoveryCode: record("saved"),
			RenewRecoveryCode:   record("renew"),
			RemoveAccess:        func(id string) { r.events <- "remove " + id },
			DismissNotice:       record("dismiss notice"),
			SetStartAtLogin:     func(on bool) { r.events <- "start at login " + strconv.FormatBool(on) },
			Quit:                record("quit"),
		},
		copy:    func(text string) { r.events <- "copy " + text },
		openURL: func(url string) { r.events <- "open " + url },
		confirm: func(asked confirmation) bool {
			r.asked = append(r.asked, asked)
			return r.answer
		},
		requestScreenRecording: record("ask for screen recording"),
		requestAccessibility:   record("ask for accessibility"),
		askServer:              func(address string) { r.events <- "ask server " + address },
	}
}

func (r *recorder) expect(t *testing.T, want ...string) {
	t.Helper()
	var got []string
	for range want {
		got = append(got, receive(t, r.events))
	}
	select {
	case extra := <-r.events:
		got = append(got, extra)
	case <-time.After(20 * time.Millisecond):
	}
	if !slices.Equal(got, want) {
		t.Errorf("effects %q, want %q", got, want)
	}
}

func TestAClickAsksForThePermissionThenOpensItsPane(t *testing.T) {
	const base = "open x-apple.systempreferences:com.apple.settings.PrivacySecurity.extension?"
	r := newRecorder()
	r.effects().perform(commandAllowScreenRecording, "", tray.State{})
	r.expect(t, "ask for screen recording", base+"Privacy_ScreenCapture")
	r.effects().perform(commandAllowAccessibility, "", tray.State{})
	r.expect(t, "ask for accessibility", base+"Privacy_Accessibility")
}

func TestRemovingAccessNeedsConfirmation(t *testing.T) {
	state := tray.State{Access: []tray.Access{
		{ID: "keep", Name: "Mine", Fingerprint: "1111"},
		{ID: "drop", Name: "Stranger", Fingerprint: "2222"},
	}}
	r := newRecorder()
	r.answer = false
	r.effects().perform(commandRemoveAccess, "drop", state)
	r.expect(t)

	r.answer = true
	r.effects().perform(commandRemoveAccess, "drop", state)
	r.expect(t, "remove drop")

	asked := r.asked[len(r.asked)-1]
	if !strings.Contains(asked.question, "Stranger") || !strings.Contains(asked.detail, "2222") {
		t.Errorf("asked %+v", asked)
	}

	r.asked = nil
	r.effects().perform(commandRemoveAccess, "gone", state)
	r.expect(t)
	if len(r.asked) != 0 {
		t.Errorf("asked about an entry that no longer exists: %+v", r.asked)
	}
}

func TestANewRecoveryCodeNeedsConfirmation(t *testing.T) {
	r := newRecorder()
	r.answer = false
	r.effects().perform(commandRenewRecoveryCode, "", tray.State{})
	r.expect(t)

	r.answer = true
	r.effects().perform(commandRenewRecoveryCode, "", tray.State{})
	r.expect(t, "renew")
	if asked := r.asked[len(r.asked)-1]; !strings.Contains(asked.detail, "old recovery code stops working") {
		t.Errorf("asked %+v", asked)
	}
}

func TestCommandsWithoutAnActionDoNothing(t *testing.T) {
	quiet := newRecorder().effects()
	quiet.actions = tray.Actions{}
	state := tray.State{Access: []tray.Access{{ID: "1"}}}
	for _, chosen := range []command{
		commandPair, commandDisconnect, commandDismissRecoveryCode, commandRenewRecoveryCode,
		commandRemoveAccess, commandDismissNotice, commandSetStartAtLogin, commandQuit, commandNone,
	} {
		quiet.perform(chosen, "1", state)
	}
}
