package session

import (
	"fmt"
	"testing"
	"time"

	"github.com/pion/webrtc/v4"

	"github.com/coinbaselarper/opendesk/host/internal/protocol"
	"github.com/coinbaselarper/opendesk/host/internal/trust"
)

func TestAViewerCannotOpenDataChannels(t *testing.T) {
	h := startHost(t)
	v := h.newViewer(t, "user-1")
	v.connect()
	v.awaitVideo()
	peers := make(chan *attempt, 1)
	h.manager.post(func() { peers <- h.manager.active })
	host := await(t, peers, "the active session")
	for index := range 500 {
		if _, err := v.peer.CreateDataChannel(fmt.Sprintf("flood-%d", index), &webrtc.DataChannelInit{}); err != nil {
			break
		}
	}
	v.expectEnd(protocol.EndTampered)
	await(t, host.finished, "the session to close")
	for _, stats := range host.peer.GetStats() {
		if peer, ok := stats.(webrtc.PeerConnectionStats); ok && peer.DataChannelsAccepted != 1 {
			t.Fatalf("kept %d channels", peer.DataChannelsAccepted)
		}
	}
	v.connect()
}

func TestOneGrantCannotKeepStartingSessions(t *testing.T) {
	h := startHost(t)
	v := h.newViewer(t, "user-1")
	grant, err := v.grant.Sign(v.issuer, v.validity)
	must(t, err)
	for range maxStartsPerGrant {
		v.requestWith(grant)
		v.offered()
	}
	v.requestWith(grant)
	v.expectReject(protocol.RejectInternal)
	v.session = trust.RandomID()
	h.relay.register(v)
	v.requestWith(grant)
	v.expectReject(protocol.RejectInternal)
	v.validity.Lifetime += time.Second
	v.request()
	v.offered()
}

func TestGrantLimitIsPerMinute(t *testing.T) {
	limiter, now := grantLimiter{}, time.Unix(1_800_000_000, 0)
	for range maxStartsPerGrant {
		if !limiter.allow("a.b.c", now) {
			t.Fatal("refused too early")
		}
	}
	if limiter.allow("a.b.c", now) || limiter.allow("a.b.other", now.Add(grantWindow-1)) {
		t.Fatal("allowed too many starts")
	}
	if !limiter.allow("a.x.c", now) || !limiter.allow("a.b.c", now.Add(grantWindow)) {
		t.Fatal("refused a fresh start")
	}
	if limiter.allow("later.b.c", now.Add(3*grantWindow)); len(limiter) != 1 {
		t.Fatalf("remembers %d grants", len(limiter))
	}
}
