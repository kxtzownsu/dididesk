package app

import (
	"fmt"
	"strings"
	"sync"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/lucideproxy/opendesk/host/internal/tray"
	"github.com/lucideproxy/opendesk/host/internal/trust"
)

type topic int

const (
	topicStartup topic = iota
	topicPairing
	topicSignaling
	topicAccess
	topicScreen
	topicInput
	topicStartAtLogin
	topicVirtualMonitor
	topicSettings
	topicCount
)

type view struct {
	started      bool
	canStartOver bool
	server       string
	machineName  string
	online       bool
	connected    bool
	viewerName   string
	pairingCode  string
	recoveryCode string
	issuers      []trust.Issuer
	recoverable  bool

	canStartAtLogin bool
	startAtLogin    bool

	canUseVirtualMonitor bool
	virtualMonitor       bool

	problems [topicCount]error
}

type board struct {
	show func(tray.State)
	lock sync.Mutex
	view view
}

func (b *board) change(apply func(*view)) {
	b.lock.Lock()
	defer b.lock.Unlock()
	apply(&b.view)
	b.show(b.view.state())
}

func (b *board) canChangeServer() error {
	b.lock.Lock()
	defer b.lock.Unlock()
	switch {
	case !b.view.started:
		return ErrStarting
	case !b.view.canChangeServer():
		return ErrServerInUse
	default:
		return nil
	}
}

func (b *board) report(about topic, err error) {
	b.change(func(v *view) { v.problems[about] = err })
}

func (v *view) state() tray.State {
	state := tray.State{
		Status: v.status(), MachineName: v.machineName, ViewerName: v.viewerName,
		Problem: v.problem(), Access: accessList(v.issuers), CanRenewRecoveryCode: v.recoverable,
		CanStartAtLogin: v.canStartAtLogin, StartAtLogin: v.startAtLogin,
		CanUseVirtualMonitor: v.canUseVirtualMonitor, VirtualMonitor: v.virtualMonitor,
		Server: v.server, NeedsServer: v.started && v.server == "", CanChangeServer: v.canChangeServer(),
		CanStartOver: v.canStartOver,
	}
	if issuer, waiting := unacknowledged(v.issuers); waiting {
		state.Notice = notice(issuer)
	}
	if !v.connected {
		state.PairingCode, state.RecoveryCode = v.pairingCode, v.recoveryCode
	}
	return state
}

func (v *view) canChangeServer() bool { return v.started && len(v.issuers) == 0 }

func (v *view) status() tray.Status {
	switch {
	case v.connected:
		return tray.StatusConnected
	case len(v.issuers) == 0:
		return tray.StatusUnpaired
	case v.online:
		return tray.StatusReady
	default:
		return tray.StatusOffline
	}
}

func (v *view) problem() string {
	for _, err := range v.problems {
		if err != nil {
			return sentence(err)
		}
	}
	return ""
}

func sentence(err error) string {
	text := strings.Join(strings.Fields(err.Error()), " ")
	first, size := utf8.DecodeRuneInString(text)
	return string(unicode.ToUpper(first)) + text[size:] + "."
}

func accessList(issuers []trust.Issuer) []tray.Access {
	entries := make([]tray.Access, 0, len(issuers))
	for _, issuer := range issuers {
		entries = append(entries, tray.Access{
			ID: issuer.Key, Name: issuer.Name(), Fingerprint: fingerprint(issuer), AddedAt: time.Unix(issuer.AddedAt, 0),
		})
	}
	return entries
}

func fingerprint(issuer trust.Issuer) string {
	text, err := trust.Fingerprint(issuer.Key)
	if err != nil {
		return "unknown"
	}
	return text
}

func unacknowledged(issuers []trust.Issuer) (trust.Issuer, bool) {
	for _, issuer := range issuers {
		if !issuer.Acknowledged {
			return issuer, true
		}
	}
	return trust.Issuer{}, false
}

func notice(issuer trust.Issuer) string {
	how := "by pairing"
	if issuer.EnrolledAt > 0 {
		how = "with the recovery code"
	}
	return fmt.Sprintf("%s got access %s. Its key is %s. If this wasn't you, remove its access.",
		issuer.Name(), how, fingerprint(issuer))
}
