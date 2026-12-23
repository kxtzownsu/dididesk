//go:build darwin

package darwin

import (
	"crypto/rand"
	"slices"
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
		PairingCode: "PAIR", RecoveryCode: "RECOVER", Problem: "broken",
	})
	items = append(items, menu(tray.State{Status: tray.StatusUnpaired})...)

	var view menuView
	var shown []string
	onMain(func() {
		view = newMenuView(target.handle)
		view.render(items, iconFor(tray.State{}))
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
		"quit",
		"pair",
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
		view.render(menu(tray.State{Status: tray.StatusConnected}), icon{symbol: "display"})
		first = view.titles()
		view.render(menu(tray.State{Status: tray.StatusReady}), icon{symbol: "display"})
		second = view.titles()
	})
	if !slices.Contains(first, "Disconnect") || slices.Contains(second, "Disconnect") || len(second) >= len(first) {
		t.Errorf("first %q, second %q", first, second)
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
			if image := iconFor(state); !view.setIcon(image) {
				t.Errorf("no system symbol named %q", image.symbol)
			}
		}
	})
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
