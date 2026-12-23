//go:build darwin

package darwin

import (
	"crypto/rand"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"testing"
	"time"
	"unsafe"

	"github.com/coinbaselarper/opendesk/host/internal/tray"
)

func receive[T any](t *testing.T, channel <-chan T) T {
	t.Helper()
	select {
	case value := <-channel:
		return value
	case <-time.After(5 * time.Second):
		t.Fatal("nothing arrived")
		panic("unreachable")
	}
}

func chooseEverything(t *testing.T, target unsafe.Pointer, items []item, r *recorder) []string {
	t.Helper()
	var shown []string
	onMain(func() { shown = titlesOf(target) })
	if len(shown) != len(items) {
		t.Fatalf("shown %q for %d items", shown, len(items))
	}
	var got []string
	for index, entry := range items {
		switch {
		case entry.separator:
		case entry.submenu != nil:
			var nested unsafe.Pointer
			onMain(func() { nested = submenuOf(target, index) })
			got = append(got, chooseEverything(t, nested, entry.submenu, r)...)
		default:
			onMain(func() { chooseIn(target, index) })
			switch entry.command {
			case commandNone:
			case commandAllowScreenRecording, commandAllowAccessibility:
				got = append(got, receive(t, r.events), receive(t, r.events))
			default:
				got = append(got, receive(t, r.events))
			}
		}
	}
	return got
}

func TestChoosingMenuItemsRunsTheirEffects(t *testing.T) {
	r := newRecorder()
	target := New()
	target.effects = r.effects()
	state := tray.State{
		Status: tray.StatusUnpaired, MachineName: "Mac “Ünïcode” \xff",
		PairingCode: "PAIR", RecoveryCode: "RECOVER", Notice: "New device",
		Access:               []tray.Access{{ID: "one", Name: "One"}, {ID: "two", Name: "Two"}},
		CanRenewRecoveryCode: true, CanStartAtLogin: true,
		Server: "https://desk.example.com", CanChangeServer: true,
	}
	target.Update(state)
	items := menu(state, access{})

	var view menuView
	var root unsafe.Pointer
	var shown []string
	onMain(func() {
		view = newMenuView(target.handle)
		view.render(items, icon{symbol: "display"})
		root = view.root()
		shown = titlesOf(root)
	})
	defer onMain(func() { view.release() })
	if !slices.Contains(shown, "Mac “Ünïcode” \uFFFD") {
		t.Errorf("shown %q", shown)
	}

	got := chooseEverything(t, root, items, r)
	want := []string{
		"dismiss notice",
		"ask server https://desk.example.com",
		"copy PAIR",
		"pair",
		"copy RECOVER",
		"saved",
		"ask for screen recording", "open " + screenRecordingSettings,
		"ask for accessibility", "open " + accessibilitySettings,
		"remove one",
		"remove two",
		"renew",
		"start at login true",
		"quit",
	}
	if !slices.Equal(got, want) {
		t.Errorf("effects %q", got)
	}
	r.expect(t)
}

func TestRenderingReplacesTheMenu(t *testing.T) {
	target := New()
	var first, second []string
	onMain(func() {
		view := newMenuView(target.handle)
		defer view.release()
		view.render(menu(tray.State{Status: tray.StatusConnected}, allGranted), icon{symbol: "display"})
		first = titlesOf(view.root())
		view.render(menu(tray.State{Status: tray.StatusReady}, allGranted), icon{symbol: "display"})
		second = titlesOf(view.root())
	})
	if !slices.Contains(first, "Disconnect") || slices.Contains(second, "Disconnect") || len(second) >= len(first) {
		t.Errorf("first %q, second %q", first, second)
	}
}

func TestStartAtLoginShowsAsACheckmark(t *testing.T) {
	target := New()
	onMain(func() {
		view := newMenuView(target.handle)
		defer view.release()
		for _, enabled := range []bool{true, false} {
			state := tray.State{CanStartAtLogin: true, StartAtLogin: enabled}
			view.render(menu(state, allGranted), icon{symbol: "display"})
			index := slices.Index(titlesOf(view.root()), "Start at Login")
			if index < 0 || checkedIn(view.root(), index) != enabled {
				t.Errorf("enabled=%v: item %d in %q", enabled, index, titlesOf(view.root()))
			}
		}
	})
}

func TestOpeningTheMenuReadsPermissionsAgain(t *testing.T) {
	target := New()
	granted := access{}
	target.access = func() access { return granted }
	target.guide = newGuide(&recordingWindows{})
	pretendRunning(t, target)
	var before, after []string
	onMain(func() {
		view := newMenuView(target.handle)
		defer view.release()
		target.surface = view
		view.open()
		before = titlesOf(view.root())
		granted = allGranted
		view.open()
		after = titlesOf(view.root())
	})
	if !slices.Contains(before, "Open Accessibility Settings…") || slices.Contains(after, "Open Accessibility Settings…") {
		t.Errorf("before %q, after %q", before, after)
	}
}

func TestReturnDoesNotConfirmADestructiveChange(t *testing.T) {
	var got string
	onMain(func() {
		got = describeConfirmation(confirmation{question: "Remove?", detail: "Gone.", action: "Remove Access"})
	})
	if want := "Remove?\nGone.\nRemove Access []\nCancel [escape]"; got != want {
		t.Errorf("confirmation %q, want %q", got, want)
	}
}

func TestEveryIconSymbolExists(t *testing.T) {
	target := New()
	onMain(func() {
		view := newMenuView(target.handle)
		defer view.release()
		for _, state := range []tray.State{
			{Status: tray.StatusUnpaired}, {Status: tray.StatusOffline}, {Status: tray.StatusReady},
			{Status: tray.StatusConnected}, {Problem: "x"}, {Notice: "x"},
		} {
			if image := iconFor(state, allGranted); !view.setIcon(image) {
				t.Errorf("no system symbol named %q", image.symbol)
			}
		}
	})
}

const bundledIconProbe = "OPENDESK_TRAY_ICON_PROBE"

func printBundledIcons() {
	view := newMenuView(New().handle)
	defer view.release()
	for _, status := range []tray.Status{tray.StatusReady, tray.StatusConnected} {
		view.setIcon(iconFor(tray.State{Status: status}, access{screenRecording: true, accessibility: true}))
		width, scales := view.iconSize()
		fmt.Printf("%dpt@%d ", width, scales)
	}
}

func TestAnAppBundleShowsTheBrandImages(t *testing.T) {
	contents := filepath.Join(t.TempDir(), "Probe.app", "Contents")
	self, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	executables := filepath.Join(contents, "MacOS")
	if err := os.MkdirAll(executables, 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.Link(self, filepath.Join(executables, "probe")); err != nil {
		t.Fatal(err)
	}
	brand := os.DirFS(filepath.Join("..", "..", "..", "..", "brand"))
	if err := os.CopyFS(filepath.Join(contents, "Resources"), brand); err != nil {
		t.Fatal(err)
	}
	info := `<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>dev.opendesk.test.tray</string>
<key>CFBundleExecutable</key><string>probe</string></dict></plist>`
	if err := os.WriteFile(filepath.Join(contents, "Info.plist"), []byte(info), 0o600); err != nil {
		t.Fatal(err)
	}

	command := exec.CommandContext(t.Context(), "./probe")
	command.Dir = executables
	command.Env = append(os.Environ(), bundledIconProbe+"=1")
	output, err := command.Output()
	if err != nil {
		t.Fatal(err)
	}
	if got := string(output); got != "16pt@2 24pt@2 " {
		t.Errorf("bundled icons %q", got)
	}
}

func TestACopiedCodeIsMarkedConcealed(t *testing.T) {
	pasteboard := "dev.opendesk.test." + rand.Text()
	var got string
	onMain(func() {
		copyText(pasteboard, "ABCDE-FGHJK")
		got = takePasteboardText(pasteboard)
	})
	if got != "concealed:ABCDE-FGHJK" {
		t.Errorf("pasteboard holds %q", got)
	}
}
