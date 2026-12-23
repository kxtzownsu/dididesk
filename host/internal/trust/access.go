package trust

import (
	"errors"
	"slices"
	"sync"
	"time"

	"github.com/coinbaselarper/opendesk/host/internal/protocol"
)

const (
	removalMemory = 10 * time.Minute
	maxIssuers    = 64
)

var (
	ErrRemoved        = errors.New("this key was removed after the enrollment was signed")
	ErrTooManyIssuers = errors.New("too many keys have access already")
)

type Issuer struct {
	Key          string              `json:"key"`
	Kind         protocol.IssuerKind `json:"kind"`
	Label        string              `json:"label,omitempty"`
	AddedAt      int64               `json:"addedAt"`
	EnrolledAt   int64               `json:"enrolledAt,omitempty"`
	Acknowledged bool                `json:"acknowledged,omitempty"`
}

func (i Issuer) Name() string {
	switch {
	case i.Label != "":
		return i.Label
	case i.Kind == protocol.IssuerProject:
		return "Paired service"
	default:
		return "Paired browser"
	}
}

type Removal struct {
	Key string `json:"key"`
	At  int64  `json:"at"`
}

type RecoveryAccess struct {
	PublicKey string `json:"publicKey"`
	MACKey    []byte `json:"macKey"`
}

type AccessRecord struct {
	Issuers  []Issuer        `json:"issuers"`
	Removals []Removal       `json:"removals,omitempty"`
	Recovery *RecoveryAccess `json:"recovery,omitempty"`
}

type Access struct {
	save    func(AccessRecord) error
	lock    sync.RWMutex
	record  AccessRecord
	unsaved bool
}

func NewAccess(record AccessRecord, save func(AccessRecord) error) *Access {
	return &Access{record: record, save: save}
}

func (a *Access) Issuers() []Issuer {
	a.lock.RLock()
	defer a.lock.RUnlock()
	return slices.Clone(a.record.Issuers)
}

func (a *Access) Find(key string) (Issuer, bool) {
	a.lock.RLock()
	defer a.lock.RUnlock()
	index := a.record.indexOf(key)
	if index < 0 {
		return Issuer{}, false
	}
	return a.record.Issuers[index], true
}

func (a *Access) Recovery() (RecoveryAccess, bool) {
	a.lock.RLock()
	defer a.lock.RUnlock()
	if a.record.Recovery == nil {
		return RecoveryAccess{}, false
	}
	return *a.record.Recovery, true
}

func (a *Access) Enroll(issuer Issuer) error {
	a.lock.Lock()
	defer a.lock.Unlock()
	replayed := func(removal Removal) bool { return removal.Key == issuer.Key && issuer.EnrolledAt <= removal.At }
	if slices.ContainsFunc(a.record.Removals, replayed) {
		return ErrRemoved
	}
	next := a.record
	next.Issuers = slices.Clone(a.record.Issuers)
	switch index := a.record.indexOf(issuer.Key); {
	case index >= 0 && next.Issuers[index].EnrolledAt >= issuer.EnrolledAt:
		return nil
	case index >= 0:
		next.Issuers[index].EnrolledAt = issuer.EnrolledAt
	case len(next.Issuers) >= maxIssuers:
		return ErrTooManyIssuers
	default:
		next.Issuers = append(next.Issuers, issuer)
	}
	return a.replaceWhenSaved(next)
}

func (a *Access) Remove(keys []string, now time.Time) error {
	return a.removeWhere(now, func(issuer Issuer) bool { return slices.Contains(keys, issuer.Key) })
}

func (a *Access) KeepOnly(keys []string, now time.Time) error {
	return a.removeWhere(now, func(issuer Issuer) bool { return !slices.Contains(keys, issuer.Key) })
}

func (a *Access) SavePending() error {
	a.lock.Lock()
	defer a.lock.Unlock()
	return a.savePending()
}

func (a *Access) ReplaceRecovery(recovery RecoveryAccess) error {
	a.lock.Lock()
	defer a.lock.Unlock()
	next := a.record
	next.Recovery = &recovery
	return a.replaceWhenSaved(next)
}

func (a *Access) Acknowledge(key string) error {
	a.lock.Lock()
	defer a.lock.Unlock()
	index := a.record.indexOf(key)
	if index < 0 {
		return nil
	}
	next := a.record
	next.Issuers = slices.Clone(a.record.Issuers)
	next.Issuers[index].Acknowledged = true
	return a.replaceWhenSaved(next)
}

func (a *Access) removeWhere(now time.Time, unwanted func(Issuer) bool) error {
	a.lock.Lock()
	defer a.lock.Unlock()
	if !slices.ContainsFunc(a.record.Issuers, unwanted) {
		return a.savePending()
	}
	removals := slices.DeleteFunc(slices.Clone(a.record.Removals), func(removal Removal) bool {
		return time.Unix(removal.At, 0).Add(removalMemory).Before(now)
	})
	var kept []Issuer
	for _, issuer := range a.record.Issuers {
		if unwanted(issuer) {
			removals = append(removals, Removal{Key: issuer.Key, At: max(now.Unix(), issuer.EnrolledAt)})
		} else {
			kept = append(kept, issuer)
		}
	}
	a.record.Issuers, a.record.Removals, a.unsaved = kept, removals, true
	return a.savePending()
}

func (a *Access) savePending() error {
	if !a.unsaved {
		return nil
	}
	return a.replaceWhenSaved(a.record)
}

func (a *Access) replaceWhenSaved(next AccessRecord) error {
	if err := a.save(next); err != nil {
		return err
	}
	a.record, a.unsaved = next, false
	return nil
}

func (r AccessRecord) indexOf(key string) int {
	return slices.IndexFunc(r.Issuers, func(issuer Issuer) bool { return issuer.Key == key })
}
