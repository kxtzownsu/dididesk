//go:build darwin

package darwin

import (
	"errors"
	"fmt"
	"slices"
	"strings"
	"testing"
)

const (
	shift   = 0x00020000
	control = 0x00040000
	option  = 0x00080000
	command = 0x00100000
	numpad  = 0x00200000
	fn      = 0x00800000

	leftShift    = 0x00000002
	rightShift   = 0x00000004
	leftCommand  = 0x00000008
	rightOption  = 0x00000040
	rightControl = 0x00002000
)

func TestEveryStandardCodeIsMapped(t *testing.T) {
	codes := []string{
		"Backquote", "Backslash", "BracketLeft", "BracketRight", "Comma", "Equal", "IntlBackslash",
		"IntlRo", "IntlYen", "Minus", "Period", "Quote", "Semicolon", "Slash", "AltLeft", "AltRight",
		"Backspace", "CapsLock", "ContextMenu", "ControlLeft", "ControlRight", "Enter", "MetaLeft",
		"MetaRight", "ShiftLeft", "ShiftRight", "Space", "Tab", "KanaMode", "Lang1", "Lang2",
		"Delete", "End", "Help", "Home", "Insert", "PageDown", "PageUp", "ArrowDown", "ArrowLeft",
		"ArrowRight", "ArrowUp", "NumLock", "NumpadAdd", "NumpadClear", "NumpadComma",
		"NumpadDecimal", "NumpadDivide", "NumpadEnter", "NumpadEqual", "NumpadMultiply",
		"NumpadSubtract", "Escape", "Fn", "PrintScreen", "ScrollLock", "Pause",
		"AudioVolumeDown", "AudioVolumeMute", "AudioVolumeUp", "MediaPlayPause",
		"MediaTrackNext", "MediaTrackPrevious",
	}
	for letter := 'A'; letter <= 'Z'; letter++ {
		codes = append(codes, "Key"+string(letter))
	}
	for digit := range 10 {
		codes = append(codes, fmt.Sprintf("Digit%d", digit), fmt.Sprintf("Numpad%d", digit))
	}
	for number := 1; number <= 20; number++ {
		codes = append(codes, fmt.Sprintf("F%d", number))
	}

	injector, mac := newTestInjector(t)
	for _, code := range codes {
		if err := injector.Key(code, true); err != nil {
			t.Errorf("%s down: %v", code, err)
		}
		if err := injector.Key(code, false); err != nil {
			t.Errorf("%s up: %v", code, err)
		}
	}
	if posted := len(mac.take()); posted != 2*len(codes) {
		t.Errorf("posted %d events, want %d", posted, 2*len(codes))
	}
	if len(codes) != len(virtualKeys)+len(mediaKeys) {
		t.Errorf("tables hold %d codes, test lists %d", len(virtualKeys)+len(mediaKeys), len(codes))
	}
}

func TestOnlyDeliberateAliasesShareAVirtualKey(t *testing.T) {
	aliases := map[string]string{
		"PrintScreen": "F13", "ScrollLock": "F14", "Pause": "F15", "Insert": "Help",
		"NumpadClear": "NumLock", "KanaMode": "Lang1",
	}
	owner := map[uint16]string{}
	for code, key := range virtualKeys {
		if _, isAlias := aliases[code]; isAlias {
			if virtualKeys[aliases[code]] != key {
				t.Errorf("%s should share a key with %s", code, aliases[code])
			}
			continue
		}
		if other, taken := owner[key]; taken {
			t.Errorf("%s and %s both map to %#x", code, other, key)
		}
		owner[key] = code
	}
}

func TestKeyCodesMatchTheMacLayout(t *testing.T) {
	want := map[string]int{
		"KeyA": 0, "KeyZ": 6, "Digit1": 18, "Digit4": 21, "Enter": 36, "Escape": 53,
		"MetaRight": 54, "MetaLeft": 55, "ShiftLeft": 56, "ArrowLeft": 123, "ArrowUp": 126,
		"F1": 122, "F20": 90, "IntlBackslash": 10, "Numpad0": 82, "Backspace": 51, "Delete": 117,
	}
	injector, mac := newTestInjector(t)
	for code, keyCode := range want {
		must(t, injector.Key(code, true))
		if got := only(t, mac).keyCode; got != keyCode {
			t.Errorf("%s built key code %d, want %d", code, got, keyCode)
		}
		must(t, injector.Key(code, false))
		mac.take()
	}
}

func TestCommandShiftFourCarriesBothModifiers(t *testing.T) {
	injector, mac := newTestInjector(t)
	steps := []struct {
		code  string
		down  bool
		kind  int
		flags uint64
	}{
		{"MetaLeft", true, flagsChanged, command | leftCommand},
		{"ShiftLeft", true, flagsChanged, command | leftCommand | shift | leftShift},
		{"Digit4", true, keyDown, command | leftCommand | shift | leftShift},
		{"Digit4", false, keyUp, command | leftCommand | shift | leftShift},
		{"ShiftLeft", false, flagsChanged, command | leftCommand},
		{"MetaLeft", false, flagsChanged, 0},
	}
	for _, step := range steps {
		must(t, injector.Key(step.code, step.down))
		got := only(t, mac)
		if int(got.kind) != step.kind || got.flags != step.flags {
			t.Errorf("%s down=%v: kind %d flags %#x, want kind %d flags %#x",
				step.code, step.down, got.kind, got.flags, step.kind, step.flags)
		}
	}
}

func TestBothSidesOfAModifierAreTrackedSeparately(t *testing.T) {
	injector, mac := newTestInjector(t)
	must(t, injector.Key("ShiftLeft", true))
	must(t, injector.Key("ShiftRight", true))
	must(t, injector.Key("ControlRight", true))
	must(t, injector.Key("AltRight", true))
	mac.take()

	must(t, injector.Key("ShiftLeft", false))
	want := uint64(shift | rightShift | control | rightControl | option | rightOption)
	if got := only(t, mac).flags; got != want {
		t.Errorf("flags %#x, want %#x", got, want)
	}
}

func TestNavigationAndKeypadKeysKeepTheirOwnFlags(t *testing.T) {
	injector, mac := newTestInjector(t)
	for code, flags := range map[string]uint64{
		"ArrowLeft": numpad | fn, "F5": fn, "Home": fn, "Numpad5": numpad, "KeyA": 0,
	} {
		must(t, injector.Key(code, true))
		if got := only(t, mac).flags; got != flags {
			t.Errorf("%s flags %#x, want %#x", code, got, flags)
		}
		must(t, injector.Key(code, false))
		mac.take()
	}
}

func TestReleasingFnClearsItsFlag(t *testing.T) {
	injector, mac := newTestInjector(t)
	must(t, injector.Key("Fn", true))
	if got := only(t, mac).flags; got != fn {
		t.Errorf("down flags %#x", got)
	}
	must(t, injector.Key("Fn", false))
	if got := only(t, mac).flags; got != 0 {
		t.Errorf("up flags %#x, want none", got)
	}
}

func TestCapsLockTogglesOnEachPress(t *testing.T) {
	const alphaShift = 0x00010000
	injector, mac := newTestInjector(t)
	for _, want := range []uint64{alphaShift, 0} {
		must(t, injector.Key("CapsLock", true))
		must(t, injector.Key("CapsLock", false))
		mac.take()
		must(t, injector.Key("KeyA", true))
		if got := only(t, mac).flags; got != want {
			t.Errorf("flags %#x, want %#x", got, want)
		}
		must(t, injector.Key("KeyA", false))
		mac.take()
	}
}

func TestRepeatedKeyDownIsAnAutorepeat(t *testing.T) {
	injector, mac := newTestInjector(t)
	must(t, injector.Key("KeyA", true))
	if only(t, mac).repeat {
		t.Error("first press is marked as repeat")
	}
	must(t, injector.Key("KeyA", true))
	if !only(t, mac).repeat {
		t.Error("second press is not marked as repeat")
	}
	must(t, injector.Key("KeyA", false))
	only(t, mac)
	must(t, injector.Key("KeyA", false))
	if posted := mac.take(); len(posted) != 0 {
		t.Errorf("released a key that was not held: %+v", posted)
	}
}

func TestMediaKeysAreSystemDefinedEvents(t *testing.T) {
	injector, mac := newTestInjector(t)
	for _, step := range []struct {
		code string
		down bool
		data int
	}{
		{"AudioVolumeUp", true, 0x00000a00},
		{"AudioVolumeUp", true, 0x00000a01},
		{"AudioVolumeUp", false, 0x00000b00},
		{"AudioVolumeDown", true, 0x00010a00},
		{"AudioVolumeMute", true, 0x00070a00},
		{"MediaPlayPause", true, 0x00100a00},
	} {
		must(t, injector.Key(step.code, step.down))
		got := only(t, mac)
		if int(got.kind) != systemDefined || got.media != step.data {
			t.Errorf("%s down=%v: kind %d data %#x, want data %#x",
				step.code, step.down, got.kind, got.media, step.data)
		}
	}
}

func TestUnknownCodeIsRejected(t *testing.T) {
	injector, mac := newTestInjector(t)
	if err := injector.Key("BrowserBack", true); !errors.Is(err, errors.ErrUnsupported) {
		t.Errorf("error %v", err)
	}
	if len(mac.take()) != 0 {
		t.Error("an unknown code posted an event")
	}
}

func TestTextIsTypedAsWritten(t *testing.T) {
	injector, mac := newTestInjector(t)
	must(t, injector.Key("ShiftLeft", true))
	mac.take()
	must(t, injector.Text("Zoë 👋🏽"))
	posted := mac.take()
	if len(posted) != 2 || posted[0].kind != keyDown || posted[1].kind != keyUp {
		t.Fatalf("posted %+v", posted)
	}
	for _, event := range posted {
		if event.text != "Zoë 👋🏽" || event.flags != 0 {
			t.Errorf("typed %q with flags %#x", event.text, event.flags)
		}
	}
}

func TestLongTextIsSplitBetweenCharacters(t *testing.T) {
	injector, mac := newTestInjector(t)
	text := strings.Repeat("a", 19) + "👋" + strings.Repeat("b", 30)
	must(t, injector.Text(text))
	var typed []string
	for _, event := range mac.take() {
		if event.kind == keyDown {
			typed = append(typed, event.text)
		}
	}
	want := []string{strings.Repeat("a", 19), "👋" + strings.Repeat("b", 18), strings.Repeat("b", 12)}
	if !slices.Equal(typed, want) {
		t.Errorf("typed %q, want %q", typed, want)
	}
}
