//go:build darwin

package darwin

import (
	"crypto/rand"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strconv"
	"testing"
	"time"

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

func TestChoosingMenuItemsRunsTheirEffects(t *testing.T) {
	chosen := make(chan string, 16)
	record := func(name string) func() { return func() { chosen <- name } }

	target := New()
	target.effects = effects{
		actions: tray.Actions{
			SetStartAtLogin:     func(enabled bool) { chosen <- "start at login " + strconv.FormatBool(enabled) },
			Pair:                record("pair"),
			Disconnect:          record("disconnect"),
			DismissRecoveryCode: record("dismiss"),
			Quit:                record("quit"),
		},
		copy:    func(text string) { chosen <- "copy " + text },
		openURL: func(url string) { chosen <- "open " + url },
	}
	items := menu(tray.State{
		Status: tray.StatusConnected, MachineName: "Mac “Ünïcode” \xff",
		PairingCode: "PAIR", RecoveryCode: "RECOVER", CanStartAtLogin: true,
	}, access{})
	items = append(items, menu(tray.State{
		Status: tray.StatusUnpaired, CanStartAtLogin: true, StartAtLogin: true,
	}, allGranted)...)

	var view menuView
	var shown []string
	onMain(func() {
		view = newMenuView(target.handle)
		view.render(items, icon{symbol: "display"})
		shown = view.titles()
	})
	defer onMain(func() { view.release() })

	if len(shown) != len(items) || shown[1] != "Mac “Ünïcode” \uFFFD" {
		t.Fatalf("shown %q", shown)
	}

	var got []string
	for index, entry := range items {
		if entry.separator {
			continue
		}
		onMain(func() { view.choose(index) })
		if entry.command != commandNone {
			got = append(got, receive(t, chosen))
		}
	}
	want := []string{
		"disconnect",
		"open " + screenRecordingSettings,
		"open " + accessibilitySettings,
		"copy PAIR",
		"copy RECOVER",
		"dismiss",
		"start at login true",
		"quit",
		"pair",
		"start at login false",
		"quit",
	}
	if !slices.Equal(got, want) {
		t.Errorf("effects %q", got)
	}
	select {
	case extra := <-chosen:
		t.Errorf("a label ran an effect: %s", extra)
	case <-time.After(50 * time.Millisecond):
	}
}

func TestRenderingReplacesTheMenu(t *testing.T) {
	target := New()
	var first, second []string
	onMain(func() {
		view := newMenuView(target.handle)
		defer view.release()
		view.render(menu(tray.State{Status: tray.StatusConnected}, allGranted), icon{symbol: "display"})
		first = view.titles()
		view.render(menu(tray.State{Status: tray.StatusReady}, allGranted), icon{symbol: "display"})
		second = view.titles()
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
			index := slices.Index(view.titles(), "Start at Login")
			if index < 0 || view.checked(index) != enabled {
				t.Errorf("enabled=%v: item %d in %q", enabled, index, view.titles())
			}
		}
	})
}

func TestOpeningTheMenuReadsPermissionsAgain(t *testing.T) {
	target := New()
	granted := access{}
	target.access = func() access { return granted }
	target.setRunning(true)
	var before, after []string
	onMain(func() {
		view := newMenuView(target.handle)
		defer view.release()
		target.surface = view
		view.open()
		before = view.titles()
		granted = allGranted
		view.open()
		after = view.titles()
	})
	if !slices.Contains(before, "Open Accessibility Settings…") || slices.Contains(after, "Open Accessibility Settings…") {
		t.Errorf("before %q, after %q", before, after)
	}
}

func TestEveryIconSymbolExists(t *testing.T) {
	target := New()
	onMain(func() {
		view := newMenuView(target.handle)
		defer view.release()
		for _, state := range []tray.State{
			{Status: tray.StatusUnpaired}, {Status: tray.StatusOffline}, {Status: tray.StatusReady},
			{Status: tray.StatusConnected}, {Problem: "x"},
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

func TestCopyPutsTheTextOnThePasteboard(t *testing.T) {
	pasteboard := "dev.opendesk.test." + rand.Text()
	var got string
	onMain(func() {
		copyText(pasteboard, "ABCDE-FGHJK")
		got = takePasteboardText(pasteboard)
	})
	if got != "ABCDE-FGHJK" {
		t.Errorf("pasteboard holds %q", got)
	}
}
