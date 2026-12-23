package session

import (
	"errors"
	"fmt"
	"time"

	"github.com/coinbaselarper/opendesk/host/internal/protocol"
	"github.com/coinbaselarper/opendesk/host/internal/trust"
)

var (
	errUntrusted  = errors.New("the grant's issuer is not trusted")
	errNoRecovery = errors.New("this computer has no recovery key")
	errOtherKey   = errors.New("the grant is not signed by the enrolled key")
)

type Authority struct {
	MachineID string
	Key       trust.SigningKey
	Access    *trust.Access
}

type viewer struct {
	trust.Grant
	kind protocol.IssuerKind
	name string
}

func (v viewer) isSameUserAs(other viewer) bool {
	if v.kind == protocol.IssuerDevice {
		return other.kind == protocol.IssuerDevice
	}
	return v.kind == other.kind && v.Issuer == other.Issuer && v.Subject == other.Subject
}

func (a Authority) admit(request protocol.SessionRequest, now time.Time) (viewer, *protocol.SessionEnrolled, error) {
	issuerKey, err := trust.ReadIssuer(request.Grant)
	if err != nil {
		return viewer{}, nil, fmt.Errorf("read the grant's issuer: %w", err)
	}
	if request.Enrollment != "" {
		return a.enroll(request, issuerKey, now)
	}
	issuer, trusted := a.Access.Find(issuerKey)
	if !trusted {
		return viewer{}, nil, errUntrusted
	}
	admitted, err := a.checkGrant(request.Grant, issuer, now)
	return admitted, nil, err
}

func (a Authority) enroll(
	request protocol.SessionRequest, issuerKey string, now time.Time,
) (viewer, *protocol.SessionEnrolled, error) {
	recovery, exists := a.Access.Recovery()
	if !exists {
		return viewer{}, nil, errNoRecovery
	}
	enrollment, err := trust.VerifyEnrollment(request.Enrollment, recovery.PublicKey, a.MachineID, now)
	if err != nil {
		return viewer{}, nil, fmt.Errorf("verify the enrollment: %w", err)
	}
	if enrollment.DeviceKey != issuerKey {
		return viewer{}, nil, errOtherKey
	}
	issuer := trust.Issuer{
		Key: enrollment.DeviceKey, Kind: protocol.IssuerDevice, Label: enrollment.Label,
		AddedAt: now.Unix(), EnrolledAt: enrollment.IssuedAt,
	}
	if _, err := a.checkGrant(request.Grant, issuer, now); err != nil {
		return viewer{}, nil, err
	}
	if err := a.Access.Enroll(issuer); err != nil {
		return viewer{}, nil, fmt.Errorf("trust the enrolled device: %w", err)
	}
	stored, trusted := a.Access.Find(issuer.Key)
	if !trusted {
		return viewer{}, nil, errUntrusted
	}
	admitted, err := a.checkGrant(request.Grant, stored, now)
	if err != nil {
		return viewer{}, nil, err
	}
	hostKey := a.Key.PublicKey()
	return admitted, &protocol.SessionEnrolled{
		SessionID: request.SessionID,
		HostKey:   hostKey,
		Proof:     trust.ProveEnrolled(recovery.MACKey, a.MachineID, hostKey, issuer.Key),
	}, nil
}

func (a Authority) checkGrant(token string, issuer trust.Issuer, now time.Time) (viewer, error) {
	grant, err := trust.VerifyGrant(token, issuer.Key, a.MachineID, now)
	if err != nil {
		return viewer{}, fmt.Errorf("verify the grant: %w", err)
	}
	name := issuer.Name()
	if issuer.Kind == protocol.IssuerProject {
		name = grant.Subject
	}
	return viewer{Grant: grant, kind: issuer.Kind, name: name}, nil
}

func (a Authority) describe(kind trust.DescriptionKind, id sessionID, challenge, sdp string) trust.Description {
	return trust.Description{
		Kind: kind, MachineID: a.MachineID, SessionID: id.session, Attempt: id.attempt,
		Challenge: challenge, SDP: sdp,
	}
}
