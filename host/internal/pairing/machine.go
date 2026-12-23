package pairing

import (
	"github.com/coinbaselarper/opendesk/host/internal/trust"
)

type Candidate struct {
	trust.HostIdentity
	Key trust.SigningKey
}

type Machine struct {
	ID     string
	Name   string
	Server string
	Key    trust.SigningKey
	Access *trust.Access
}

func (m *Machine) IsAbandoned() bool {
	_, recoverable := m.Access.Recovery()
	return !recoverable && len(m.Access.Issuers()) == 0
}

func (m *Machine) RenewRecoveryCode() (string, error) {
	secret := trust.NewRecoverySecret()
	keys, err := secret.Derive(m.ID)
	if err != nil {
		return "", err
	}
	if err := m.Access.ReplaceRecovery(keys.Access()); err != nil {
		return "", err
	}
	return secret.Printed(), nil
}
