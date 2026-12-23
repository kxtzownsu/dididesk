package trust

import (
	"errors"
	"testing"
	"time"

	"github.com/coinbaselarper/opendesk/host/internal/protocol"
)

var removedAt = time.Unix(1_800_000_000, 0)

type memory struct {
	record AccessRecord
	err    error
}

func (m *memory) save(record AccessRecord) error {
	if m.err == nil {
		m.record = record
	}
	return m.err
}

func device(enrolledAt time.Time) Issuer {
	return Issuer{Key: NewSigningKey().PublicKey(), Kind: protocol.IssuerDevice, EnrolledAt: enrolledAt.Unix()}
}

func must(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}

func TestFingerprintFixtures(t *testing.T) {
	var cases []struct {
		PublicKey   string `json:"publicKey"`
		Fingerprint string `json:"fingerprint"`
	}
	readFixture(t, "fingerprints.json", &cases)
	if len(cases) == 0 {
		t.Fatal("no fixtures")
	}
	for _, item := range cases {
		if fingerprint, err := Fingerprint(item.PublicKey); err != nil || fingerprint != item.Fingerprint {
			t.Errorf("%s has fingerprint %s, %v", item.PublicKey, fingerprint, err)
		}
	}
	if _, err := Fingerprint("short"); err == nil {
		t.Error("a malformed key has a fingerprint")
	}
}

func TestRemovedKeysNeedALaterEnrollment(t *testing.T) {
	store := &memory{}
	access := NewAccess(AccessRecord{}, store.save)
	issuer := device(removedAt.Add(-time.Minute))
	must(t, access.Enroll(issuer))
	must(t, access.Remove([]string{issuer.Key}, removedAt))
	restarted := NewAccess(store.record, store.save)
	for offset, want := range map[time.Duration]error{
		-time.Minute: ErrRemoved, 0: ErrRemoved,
	} {
		issuer.EnrolledAt = removedAt.Add(offset).Unix()
		if err := restarted.Enroll(issuer); !errors.Is(err, want) {
			t.Fatalf("a token from %s returned %v", offset, err)
		}
	}
	if len(restarted.Issuers()) != 0 {
		t.Fatal("a replayed enrollment was trusted")
	}
	issuer.EnrolledAt = removedAt.Unix() + 1
	must(t, restarted.Enroll(issuer))
	if _, trusted := restarted.Find(issuer.Key); !trusted {
		t.Fatal("a new enrollment was refused")
	}
}

func TestTokenFromAFastClockCannotBeReplayed(t *testing.T) {
	access := NewAccess(AccessRecord{}, (&memory{}).save)
	issuer := device(removedAt.Add(-time.Minute))
	must(t, access.Enroll(issuer))
	issuer.EnrolledAt = removedAt.Add(50 * time.Second).Unix()
	must(t, access.Enroll(issuer))
	must(t, access.Remove([]string{issuer.Key}, removedAt))
	if err := access.Enroll(issuer); !errors.Is(err, ErrRemoved) {
		t.Fatalf("the used token returned %v", err)
	}
}

func TestRemovalsAreForgottenAfterTenMinutes(t *testing.T) {
	store := &memory{}
	access := NewAccess(AccessRecord{}, store.save)
	first, second := device(time.Time{}), device(time.Time{})
	must(t, access.Enroll(first))
	must(t, access.Enroll(second))
	must(t, access.Remove([]string{first.Key}, removedAt))
	must(t, access.Remove([]string{second.Key}, removedAt.Add(11*time.Minute)))
	if len(store.record.Removals) != 1 || store.record.Removals[0].Key != second.Key {
		t.Fatalf("remembers %+v", store.record.Removals)
	}
}

func TestServerListOnlyRemoves(t *testing.T) {
	access := NewAccess(AccessRecord{}, (&memory{}).save)
	kept, gone, stranger := device(time.Time{}), device(time.Time{}), NewSigningKey().PublicKey()
	must(t, access.Enroll(kept))
	must(t, access.Enroll(gone))
	must(t, access.KeepOnly([]string{kept.Key, stranger}, removedAt))
	if issuers := access.Issuers(); len(issuers) != 1 || issuers[0] != kept {
		t.Fatalf("trusts %+v", issuers)
	}
}

func TestFailedSavesNeverGrantAndAlwaysRevoke(t *testing.T) {
	store := &memory{}
	access := NewAccess(AccessRecord{}, store.save)
	trusted, late := device(time.Time{}), device(time.Time{})
	must(t, access.Enroll(trusted))
	store.err = errors.New("keychain is locked")
	if err := access.Enroll(late); !errors.Is(err, store.err) {
		t.Fatalf("returned %v", err)
	}
	if _, found := access.Find(late.Key); found {
		t.Fatal("trusts a key that was not saved")
	}
	if err := access.ReplaceRecovery(RecoveryAccess{PublicKey: "x"}); !errors.Is(err, store.err) {
		t.Fatalf("returned %v", err)
	}
	if _, exists := access.Recovery(); exists {
		t.Fatal("uses a recovery key that was not saved")
	}
	if err := access.Remove([]string{trusted.Key}, removedAt); !errors.Is(err, store.err) {
		t.Fatalf("returned %v", err)
	}
	if _, found := access.Find(trusted.Key); found {
		t.Fatal("a removed key still has access")
	}
}

func TestAccessIsLimited(t *testing.T) {
	access := NewAccess(AccessRecord{}, (&memory{}).save)
	for range maxIssuers {
		must(t, access.Enroll(device(time.Time{})))
	}
	if err := access.Enroll(device(time.Time{})); !errors.Is(err, ErrTooManyIssuers) {
		t.Fatalf("returned %v", err)
	}
}

func TestAFailedRemovalIsSavedLater(t *testing.T) {
	store := &memory{}
	access := NewAccess(AccessRecord{}, store.save)
	gone, kept := device(time.Time{}), device(time.Time{})
	must(t, access.Enroll(gone))
	must(t, access.Enroll(kept))
	must(t, access.SavePending())
	store.err = errors.New("keychain is locked")
	for _, item := range []struct {
		name string
		try  func() error
	}{
		{"removing", func() error { return access.Remove([]string{gone.Key}, removedAt) }},
		{"hearing it again", func() error { return access.Remove([]string{gone.Key}, removedAt) }},
		{"the next server list", func() error { return access.KeepOnly([]string{kept.Key}, removedAt) }},
		{"trying again", access.SavePending},
	} {
		if err := item.try(); !errors.Is(err, store.err) {
			t.Fatalf("%s hides that the removal is not saved: %v", item.name, err)
		}
	}
	if len(store.record.Issuers) != 2 {
		t.Fatal("the store changed although it was locked")
	}
	store.err = nil
	must(t, access.SavePending())
	if issuers := store.record.Issuers; len(issuers) != 1 || issuers[0].Key != kept.Key {
		t.Fatalf("saved %+v", issuers)
	}
}
