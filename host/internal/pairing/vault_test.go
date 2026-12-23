package pairing

import (
	"errors"
	"maps"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/lucideproxy/opendesk/host/internal/config"
	"github.com/lucideproxy/opendesk/host/internal/keystore"
	"github.com/lucideproxy/opendesk/host/internal/protocol"
	"github.com/lucideproxy/opendesk/host/internal/trust"
)

const testServer = "https://desk.example.com"

type fakeSecrets struct {
	values map[string][]byte
	getErr error
}

func (f *fakeSecrets) Get(name string) ([]byte, error) {
	if f.getErr != nil {
		return nil, f.getErr
	}
	value, ok := f.values[name]
	if !ok {
		return nil, keystore.ErrNotFound
	}
	return value, nil
}

func (f *fakeSecrets) Set(name string, value []byte) error {
	f.values[name] = value
	return nil
}

func (f *fakeSecrets) Delete(name string) error {
	if _, ok := f.values[name]; !ok {
		return keystore.ErrNotFound
	}
	delete(f.values, name)
	return nil
}

func newVault(t *testing.T) (*Vault, *fakeSecrets) {
	t.Helper()
	secrets := &fakeSecrets{values: map[string][]byte{}}
	return NewVault(config.Folder(t.TempDir()), secrets), secrets
}

func pairVault(t *testing.T, vault *Vault, issuer trust.Issuer) (*Machine, string) {
	t.Helper()
	candidate, err := vault.NewCandidate("Desk", protocol.PlatformLinux)
	if err != nil {
		t.Fatal(err)
	}
	machine, code, err := vault.Adopt(candidate, testServer, issuer)
	if err != nil {
		t.Fatal(err)
	}
	return machine, code
}

func load(t *testing.T, vault *Vault) *Machine {
	t.Helper()
	machine, err := vault.Load()
	if err != nil {
		t.Fatal(err)
	}
	return machine
}

func TestPairingSurvivesARestart(t *testing.T) {
	vault, _ := newVault(t)
	if _, err := vault.Load(); !errors.Is(err, ErrUnpaired) {
		t.Fatalf("an empty folder loaded with %v", err)
	}
	issuer := newIssuer()
	machine, code := pairVault(t, vault, issuer)
	reloaded := load(t, vault)
	if reloaded.ID != machine.ID || reloaded.Key.PublicKey() != machine.Key.PublicKey() ||
		reloaded.Server != testServer || reloaded.Name != "Desk" {
		t.Fatalf("reloaded %+v", reloaded)
	}
	if _, trusted := reloaded.Access.Find(issuer.Key); !trusted {
		t.Fatal("the issuer was forgotten")
	}
	secret, err := protocol.DecodeRecoveryCode(code)
	if err != nil {
		t.Fatal(err)
	}
	keys, err := trust.RecoverySecret(secret).Derive(machine.ID)
	if err != nil {
		t.Fatal(err)
	}
	recovery, exists := reloaded.Access.Recovery()
	if !exists || recovery.PublicKey != keys.SigningKey.PublicKey() || !slices.Equal(recovery.MACKey, keys.MACKey) {
		t.Fatal("the recovery code does not match what was saved")
	}
}

func TestSecretsStayOutOfFiles(t *testing.T) {
	vault, secrets := newVault(t)
	issuer := newIssuer()
	machine, code := pairVault(t, vault, issuer)
	paths, err := filepath.Glob(filepath.Join(string(vault.folder), "*"))
	if err != nil || len(paths) != 1 {
		t.Fatalf("found %v, %v", paths, err)
	}
	var files strings.Builder
	for _, path := range paths {
		data, err := os.ReadFile(path)
		if err != nil {
			t.Fatal(err)
		}
		files.Write(data)
	}
	for _, secret := range []string{code, machine.ID, machine.Server, machine.Key.PublicKey(), issuer.Key} {
		if strings.Contains(files.String(), secret) {
			t.Fatal("something that decides who gets in was written to a file")
		}
	}
	for _, value := range secrets.values {
		if strings.Contains(string(value), code) {
			t.Fatal("the recovery code was saved")
		}
	}
}

func TestUnreadableKeystoreKeepsThePairing(t *testing.T) {
	vault, secrets := newVault(t)
	machine, _ := pairVault(t, vault, newIssuer())
	before := maps.Clone(secrets.values)
	for _, failure := range []error{errors.New("keychain is locked"), errors.New("access denied after a rebuild")} {
		secrets.getErr = failure
		if _, err := vault.Load(); !errors.Is(err, ErrKeystore) || errors.Is(err, ErrUnpaired) {
			t.Fatalf("%v loaded with %v", failure, err)
		}
		if _, err := vault.NewCandidate("Desk", protocol.PlatformLinux); !errors.Is(err, ErrKeystore) {
			t.Fatalf("%v made a new identity, %v", failure, err)
		}
	}
	secrets.getErr = nil
	if !maps.EqualFunc(before, secrets.values, slices.Equal[[]byte]) || load(t, vault).ID != machine.ID {
		t.Fatal("the pairing was changed")
	}
}

func TestLostKeyMeansUnpaired(t *testing.T) {
	vault, secrets := newVault(t)
	pairVault(t, vault, newIssuer())
	clear(secrets.values)
	if _, err := vault.Load(); !errors.Is(err, ErrUnpaired) {
		t.Fatalf("loaded without a key: %v", err)
	}
}

func TestPairingAgainReplacesTheMachine(t *testing.T) {
	vault, secrets := newVault(t)
	oldIssuer, newOwner := newIssuer(), newIssuer()
	first, _ := pairVault(t, vault, oldIssuer)
	second, _ := pairVault(t, vault, newOwner)
	if first.ID == second.ID || first.Key.PublicKey() == second.Key.PublicKey() {
		t.Fatal("the identity was reused")
	}
	reloaded := load(t, vault)
	if _, trusted := reloaded.Access.Find(oldIssuer.Key); trusted || reloaded.ID != second.ID {
		t.Fatal("the previous owner is still trusted")
	}
	if len(secrets.values) != 1 {
		t.Fatalf("%d secrets are left", len(secrets.values))
	}
}

func TestResetRemovesEverything(t *testing.T) {
	vault, secrets := newVault(t)
	pairVault(t, vault, newIssuer())
	if err := vault.Reset(); err != nil {
		t.Fatal(err)
	}
	entries, err := os.ReadDir(string(vault.folder))
	if err != nil || len(entries) != 0 || len(secrets.values) != 0 {
		t.Fatalf("left %v and %d secrets, %v", entries, len(secrets.values), err)
	}
	if err := vault.Reset(); err != nil {
		t.Fatalf("resetting twice: %v", err)
	}
}

func TestStartAtLoginIsAskedOnce(t *testing.T) {
	vault, _ := newVault(t)
	pairVault(t, vault, newIssuer())
	for index, want := range []bool{true, false} {
		if first, err := vault.AskOnceAboutStartAtLogin(); err != nil || first != want {
			t.Fatalf("answer %d is %v, %v", index, first, err)
		}
	}
	pairVault(t, vault, newIssuer())
	if first, err := vault.AskOnceAboutStartAtLogin(); err != nil || first {
		t.Fatalf("pairing again asked once more, %v", err)
	}
}

func TestTheVirtualMonitorSettingIsRemembered(t *testing.T) {
	vault, _ := newVault(t)
	if enabled, err := vault.VirtualMonitor(); err != nil || enabled {
		t.Fatalf("starts as %v, %v", enabled, err)
	}
	if err := vault.SetVirtualMonitor(true); err != nil {
		t.Fatal(err)
	}
	pairVault(t, vault, newIssuer())
	if first, err := vault.AskOnceAboutStartAtLogin(); err != nil || !first {
		t.Fatalf("start at login is %v, %v", first, err)
	}
	if enabled, err := vault.VirtualMonitor(); err != nil || !enabled {
		t.Fatalf("became %v, %v", enabled, err)
	}
}

func TestSettingsChangedAtOnceAreAllKept(t *testing.T) {
	vault, _ := newVault(t)
	for range 50 {
		var group sync.WaitGroup
		group.Go(func() {
			if err := vault.SetVirtualMonitor(true); err != nil {
				t.Error(err)
			}
		})
		group.Go(func() {
			if _, err := vault.AskOnceAboutStartAtLogin(); err != nil {
				t.Error(err)
			}
		})
		group.Wait()
		if settings, err := vault.folder.Load(); err != nil || !settings.VirtualMonitor || !settings.StartAtLoginAsked {
			t.Fatalf("kept %+v, %v", settings, err)
		}
		if err := vault.Reset(); err != nil {
			t.Fatal(err)
		}
	}
}

func TestPlantedFilesGrantNothing(t *testing.T) {
	vault, _ := newVault(t)
	planted := newIssuer()
	plant := func(machineID string) {
		t.Helper()
		access := map[string]any{"machineId": machineID, "issuers": []trust.Issuer{planted}}
		host := map[string]any{
			"machineId": machineID, "server": "https://evil.example.com", "recoveryKey": planted.Key,
			"issuers": []trust.Issuer{planted}, "access": access,
		}
		for name, content := range map[string]any{
			"issuers.json": access, "issuers-" + machineID + ".json": access, "host.json": host,
		} {
			if err := config.WriteFile(filepath.Join(string(vault.folder), name), content); err != nil {
				t.Fatal(err)
			}
		}
	}
	plant("machine_0123456789AB")
	if _, err := vault.Load(); !errors.Is(err, ErrUnpaired) {
		t.Fatalf("planted files paired the machine: %v", err)
	}
	machine, _ := pairVault(t, vault, newIssuer())
	recovery, _ := machine.Access.Recovery()
	plant(machine.ID)
	reloaded := load(t, vault)
	if _, trusted := reloaded.Access.Find(planted.Key); trusted || len(reloaded.Access.Issuers()) != 1 {
		t.Fatal("a planted key is trusted")
	}
	if found, _ := reloaded.Access.Recovery(); found.PublicKey != recovery.PublicKey || reloaded.Server != testServer {
		t.Fatal("a planted file changed the recovery key or the server")
	}
}

func TestOnlyDevicesGetARecoveryCode(t *testing.T) {
	vault, _ := newVault(t)
	project := trust.Issuer{Key: trust.NewSigningKey().PublicKey(), Kind: protocol.IssuerProject}
	machine, code := pairVault(t, vault, project)
	if _, exists := machine.Access.Recovery(); exists || code != "" {
		t.Fatal("a project got a recovery code")
	}
	if machine.IsAbandoned() {
		t.Fatal("a machine with access counts as abandoned")
	}
	if err := machine.Access.KeepOnly(nil, time.Now()); err != nil || !load(t, vault).IsAbandoned() {
		t.Fatalf("a machine nobody can reach is not abandoned, %v", err)
	}
}

func TestRenewingReplacesTheRecoveryCode(t *testing.T) {
	vault, _ := newVault(t)
	issuer := newIssuer()
	machine, oldCode := pairVault(t, vault, issuer)
	old, _ := machine.Access.Recovery()
	code, err := machine.RenewRecoveryCode()
	if err != nil || code == oldCode {
		t.Fatalf("renewed to the same code, %v", err)
	}
	reloaded := load(t, vault)
	renewed, exists := reloaded.Access.Recovery()
	if !exists || renewed.PublicKey == old.PublicKey || slices.Equal(renewed.MACKey, old.MACKey) {
		t.Fatal("the old recovery keys still work")
	}
	if _, trusted := reloaded.Access.Find(issuer.Key); !trusted {
		t.Fatal("renewing removed a browser")
	}
}

func TestDamagedPairingIsNotTreatedAsUnpaired(t *testing.T) {
	vault, secrets := newVault(t)
	pairVault(t, vault, newIssuer())
	for name := range secrets.values {
		secrets.values[name] = []byte("{")
	}
	if _, err := vault.Load(); !errors.Is(err, ErrDamaged) || errors.Is(err, ErrUnpaired) {
		t.Fatalf("loaded with %v", err)
	}
}

func TestAnOldPairingCannotOverwriteANewOne(t *testing.T) {
	vault, _ := newVault(t)
	oldIssuer := newIssuer()
	old, _ := pairVault(t, vault, oldIssuer)
	current, _ := pairVault(t, vault, newIssuer())
	if err := old.Access.Remove([]string{oldIssuer.Key}, time.Now()); !errors.Is(err, ErrSuperseded) {
		t.Fatalf("saved over the new pairing: %v", err)
	}
	if load(t, vault).ID != current.ID {
		t.Fatal("the new pairing was lost")
	}
	if err := vault.Forget(); err != nil {
		t.Fatal(err)
	}
	if _, err := current.RenewRecoveryCode(); !errors.Is(err, ErrUnpaired) {
		t.Fatalf("a removed pairing came back: %v", err)
	}
}

func TestPendingServerLastsUntilSomeoneHasAccess(t *testing.T) {
	const next = "https://next.example.com"
	vault, _ := newVault(t)
	expect := func(want string) {
		t.Helper()
		if got, err := vault.PendingServer(); err != nil || got != want {
			t.Fatalf("remembers %q, %v", got, err)
		}
	}
	remember := func() {
		t.Helper()
		if err := vault.SetPendingServer(next); err != nil {
			t.Fatal(err)
		}
		expect(next)
	}
	owner := trust.Issuer{Key: trust.NewSigningKey().PublicKey(), Kind: protocol.IssuerDevice}
	remember()
	if _, err := vault.Load(); !errors.Is(err, ErrUnpaired) {
		t.Fatalf("a pending server counts as paired: %v", err)
	}
	machine, _ := pairVault(t, vault, owner)
	expect("")

	if err := machine.Access.Remove([]string{owner.Key}, time.Now()); err != nil {
		t.Fatal(err)
	}
	remember()
	if _, err := machine.RenewRecoveryCode(); err != nil {
		t.Fatal(err)
	}
	expect(next)
	owner.EnrolledAt = time.Now().Add(time.Minute).Unix()
	if err := machine.Access.Enroll(owner); err != nil {
		t.Fatal(err)
	}
	expect("")
	if kept := load(t, vault); kept.Server != testServer || kept.ID != machine.ID {
		t.Fatalf("moved to %s", kept.Server)
	}
}
