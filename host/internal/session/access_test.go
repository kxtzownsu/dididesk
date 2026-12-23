package session

import (
	"testing"
	"time"

	"github.com/coinbaselarper/opendesk/host/internal/protocol"
	"github.com/coinbaselarper/opendesk/host/internal/trust"
)

func (h *testHost) trust(t *testing.T, kind protocol.IssuerKind) trust.SigningKey {
	t.Helper()
	key := trust.NewSigningKey()
	must(t, h.access.Enroll(trust.Issuer{Key: key.PublicKey(), Kind: kind}))
	return key
}

func (v *testViewer) expectEnd(code protocol.EndCode) {
	v.t.Helper()
	end, ended := nextMessageAny(v).(protocol.SessionEnd)
	if !ended || end.Code != code || end.Attempt != v.attempt {
		v.t.Fatalf("got %+v instead of %s", end, code)
	}
}

func (v *testViewer) expectReject(code protocol.RejectCode) {
	v.t.Helper()
	reject, rejected := nextMessageAny(v).(protocol.SessionReject)
	if !rejected || reject.Code != code || reject.Attempt != v.attempt {
		v.t.Fatalf("got %+v instead of %s", reject, code)
	}
}

func (v *testViewer) expectAlive() {
	v.t.Helper()
	v.sendControl(protocol.Ping{ID: 5})
	nextControl[protocol.Pong](v)
}

func TestRemovingAccessEndsADirectSession(t *testing.T) {
	for name, remove := range map[string]func(*testHost, string){
		"on the server": func(h *testHost, issuer string) { h.relay.toHost(protocol.ServerRevoked{Issuer: issuer}) },
		"in the menu":   func(h *testHost, issuer string) { h.manager.RemoveAccess(issuer) },
	} {
		t.Run(name, func(t *testing.T) {
			h := startHost(t)
			other := h.trust(t, protocol.IssuerDevice)
			v := h.newViewer(t, "user-1")
			v.connect()
			v.awaitVideo()
			injector := h.injector(t, 0)
			v.sendControl(protocol.Key{Code: "KeyA", Down: true})
			eventually(t, "a held key", func() bool { return injector.saw("key KeyA true") })
			remove(h, trust.NewSigningKey().PublicKey())
			v.expectAlive()
			remove(h, h.issuer.PublicKey())
			v.expectEnd(protocol.EndAccessRemoved)
			eventually(t, "input to close", injector.isClosed)
			eventually(t, "capture to close", h.source(t, 0).isClosed)
			if !injector.saw("key KeyA false") {
				t.Fatal("a held key survived")
			}
			v.request()
			v.expectReject(protocol.RejectUnauthorized)
			if _, trusted := h.access.Find(other.PublicKey()); !trusted {
				t.Fatal("another browser lost access")
			}
		})
	}
}

func TestRemovalWhileOfflineEndsTheSessionOnReconnect(t *testing.T) {
	h := startHost(t)
	other := h.trust(t, protocol.IssuerDevice)
	v := h.newViewer(t, "user-1")
	v.connect()
	v.awaitVideo()
	h.relay.admit([]string{other.PublicKey(), trust.NewSigningKey().PublicKey()})
	h.relay.dropHost()
	await(t, h.online, "signaling to return")
	v.expectEnd(protocol.EndAccessRemoved)
	eventually(t, "capture to close", h.source(t, 0).isClosed)
	if issuers := h.access.Issuers(); len(issuers) != 1 || issuers[0].Key != other.PublicKey() {
		t.Fatalf("trusts %+v", issuers)
	}
}

func TestRemovalEndsAPendingAttempt(t *testing.T) {
	h := startHost(t)
	v := h.newViewer(t, "user-1")
	v.request()
	v.offered()
	h.manager.RemoveAccess(h.issuer.PublicKey())
	v.expectEnd(protocol.EndAccessRemoved)
}

func TestReplayedEnrollmentIsRefusedAfterARemoval(t *testing.T) {
	h := startHost(t)
	device := trust.NewSigningKey()
	enroll := func(issuedAt time.Time) string {
		token, err := trust.Enrollment{MachineID: testMachine, DeviceKey: device.PublicKey(), Label: "Laptop"}.
			Sign(h.recovery.SigningKey, trust.Validity{IssuedAt: issuedAt, Lifetime: time.Minute})
		must(t, err)
		return token
	}
	v := h.newViewer(t, "user-1")
	v.issuer, v.enrollment = device, enroll(time.Now().Add(-time.Second))
	v.connect()
	h.relay.toHost(protocol.ServerRevoked{Issuer: device.PublicKey()})
	v.expectEnd(protocol.EndAccessRemoved)
	v.request()
	v.expectReject(protocol.RejectUnauthorized)
	v.enrollment = enroll(time.Now().Add(2 * time.Second))
	v.connect()
}

func TestTakeoverNeedsTheSameUser(t *testing.T) {
	for name, item := range map[string]struct {
		first, second protocol.IssuerKind
		sharedIssuer  bool
		subject       string
		takesOver     bool
	}{
		"two devices":                {protocol.IssuerDevice, protocol.IssuerDevice, false, "someone", true},
		"one project, same user":     {protocol.IssuerProject, protocol.IssuerProject, true, "user-1", true},
		"one project, another user":  {protocol.IssuerProject, protocol.IssuerProject, true, "user-2", false},
		"two projects, same subject": {protocol.IssuerProject, protocol.IssuerProject, false, "user-1", false},
		"a device after a project":   {protocol.IssuerProject, protocol.IssuerDevice, false, "user-1", false},
		"a project after a device":   {protocol.IssuerDevice, protocol.IssuerProject, false, "user-1", false},
	} {
		t.Run(name, func(t *testing.T) {
			h := startHost(t)
			first := h.newViewer(t, "user-1")
			first.issuer = h.trust(t, item.first)
			first.connect()
			second := h.newViewer(t, item.subject)
			second.issuer = first.issuer
			if !item.sharedIssuer {
				second.issuer = h.trust(t, item.second)
			}
			if item.takesOver {
				second.connect()
				first.expectEnd(protocol.EndReplaced)
				return
			}
			second.request()
			second.expectReject(protocol.RejectBusy)
			first.expectAlive()
		})
	}
}

func TestLateEndingsAreIgnored(t *testing.T) {
	h := startHost(t)
	v := h.newViewer(t, "user-1")
	v.request()
	v.offered()
	v.connect()
	h.relay.toHost(protocol.SessionEnd{SessionID: v.session, Attempt: v.attempt - 1, Code: protocol.EndRouteFailed})
	v.expectAlive()
	h.relay.toHost(protocol.SessionEnd{SessionID: v.session, Attempt: v.attempt - 1, Code: protocol.EndAccessRemoved})
	eventually(t, "the session to end", h.source(t, 0).isClosed)
}

func TestServerDisconnectKeepsAccess(t *testing.T) {
	h := startHost(t)
	v := h.newViewer(t, "user-1")
	v.connect()
	v.awaitVideo()
	h.relay.toHost(protocol.ServerDisconnect{})
	v.expectEnd(protocol.EndAccessRemoved)
	eventually(t, "capture to close", h.source(t, 0).isClosed)
	if len(h.access.Issuers()) != 1 || h.relay.hostConnections() != 1 {
		t.Fatal("the host lost its access list or its connection")
	}
	v.connect()
	v.awaitVideo()
}
