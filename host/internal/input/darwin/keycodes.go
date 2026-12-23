//go:build darwin

package darwin

/*
#include <Carbon/Carbon.h>
#include <IOKit/hidsystem/ev_keymap.h>
*/
import "C"

var virtualKeys = map[string]uint16{
	"KeyA": C.kVK_ANSI_A, "KeyB": C.kVK_ANSI_B, "KeyC": C.kVK_ANSI_C, "KeyD": C.kVK_ANSI_D,
	"KeyE": C.kVK_ANSI_E, "KeyF": C.kVK_ANSI_F, "KeyG": C.kVK_ANSI_G, "KeyH": C.kVK_ANSI_H,
	"KeyI": C.kVK_ANSI_I, "KeyJ": C.kVK_ANSI_J, "KeyK": C.kVK_ANSI_K, "KeyL": C.kVK_ANSI_L,
	"KeyM": C.kVK_ANSI_M, "KeyN": C.kVK_ANSI_N, "KeyO": C.kVK_ANSI_O, "KeyP": C.kVK_ANSI_P,
	"KeyQ": C.kVK_ANSI_Q, "KeyR": C.kVK_ANSI_R, "KeyS": C.kVK_ANSI_S, "KeyT": C.kVK_ANSI_T,
	"KeyU": C.kVK_ANSI_U, "KeyV": C.kVK_ANSI_V, "KeyW": C.kVK_ANSI_W, "KeyX": C.kVK_ANSI_X,
	"KeyY": C.kVK_ANSI_Y, "KeyZ": C.kVK_ANSI_Z,

	"Digit0": C.kVK_ANSI_0, "Digit1": C.kVK_ANSI_1, "Digit2": C.kVK_ANSI_2, "Digit3": C.kVK_ANSI_3,
	"Digit4": C.kVK_ANSI_4, "Digit5": C.kVK_ANSI_5, "Digit6": C.kVK_ANSI_6, "Digit7": C.kVK_ANSI_7,
	"Digit8": C.kVK_ANSI_8, "Digit9": C.kVK_ANSI_9,

	"Backquote": C.kVK_ANSI_Grave, "Minus": C.kVK_ANSI_Minus, "Equal": C.kVK_ANSI_Equal,
	"BracketLeft": C.kVK_ANSI_LeftBracket, "BracketRight": C.kVK_ANSI_RightBracket,
	"Backslash": C.kVK_ANSI_Backslash, "Semicolon": C.kVK_ANSI_Semicolon, "Quote": C.kVK_ANSI_Quote,
	"Comma": C.kVK_ANSI_Comma, "Period": C.kVK_ANSI_Period, "Slash": C.kVK_ANSI_Slash,
	"IntlBackslash": C.kVK_ISO_Section, "IntlRo": C.kVK_JIS_Underscore, "IntlYen": C.kVK_JIS_Yen,
	"KanaMode": C.kVK_JIS_Kana, "Lang1": C.kVK_JIS_Kana, "Lang2": C.kVK_JIS_Eisu,

	"Enter": C.kVK_Return, "Tab": C.kVK_Tab, "Space": C.kVK_Space, "Backspace": C.kVK_Delete,
	"Escape": C.kVK_Escape, "CapsLock": C.kVK_CapsLock, "ContextMenu": C.kVK_ContextualMenu,
	"ShiftLeft": C.kVK_Shift, "ShiftRight": C.kVK_RightShift,
	"ControlLeft": C.kVK_Control, "ControlRight": C.kVK_RightControl,
	"AltLeft": C.kVK_Option, "AltRight": C.kVK_RightOption,
	"MetaLeft": C.kVK_Command, "MetaRight": C.kVK_RightCommand,
	"Fn": C.kVK_Function,

	"Insert": C.kVK_Help, "Help": C.kVK_Help, "Delete": C.kVK_ForwardDelete,
	"Home": C.kVK_Home, "End": C.kVK_End, "PageUp": C.kVK_PageUp, "PageDown": C.kVK_PageDown,
	"ArrowLeft": C.kVK_LeftArrow, "ArrowRight": C.kVK_RightArrow,
	"ArrowUp": C.kVK_UpArrow, "ArrowDown": C.kVK_DownArrow,

	"F1": C.kVK_F1, "F2": C.kVK_F2, "F3": C.kVK_F3, "F4": C.kVK_F4, "F5": C.kVK_F5,
	"F6": C.kVK_F6, "F7": C.kVK_F7, "F8": C.kVK_F8, "F9": C.kVK_F9, "F10": C.kVK_F10,
	"F11": C.kVK_F11, "F12": C.kVK_F12, "F13": C.kVK_F13, "F14": C.kVK_F14, "F15": C.kVK_F15,
	"F16": C.kVK_F16, "F17": C.kVK_F17, "F18": C.kVK_F18, "F19": C.kVK_F19, "F20": C.kVK_F20,
	"PrintScreen": C.kVK_F13, "ScrollLock": C.kVK_F14, "Pause": C.kVK_F15,

	"NumLock": C.kVK_ANSI_KeypadClear, "NumpadClear": C.kVK_ANSI_KeypadClear,
	"Numpad0": C.kVK_ANSI_Keypad0, "Numpad1": C.kVK_ANSI_Keypad1, "Numpad2": C.kVK_ANSI_Keypad2,
	"Numpad3": C.kVK_ANSI_Keypad3, "Numpad4": C.kVK_ANSI_Keypad4, "Numpad5": C.kVK_ANSI_Keypad5,
	"Numpad6": C.kVK_ANSI_Keypad6, "Numpad7": C.kVK_ANSI_Keypad7, "Numpad8": C.kVK_ANSI_Keypad8,
	"Numpad9": C.kVK_ANSI_Keypad9, "NumpadDecimal": C.kVK_ANSI_KeypadDecimal,
	"NumpadComma": C.kVK_JIS_KeypadComma, "NumpadAdd": C.kVK_ANSI_KeypadPlus,
	"NumpadSubtract": C.kVK_ANSI_KeypadMinus, "NumpadMultiply": C.kVK_ANSI_KeypadMultiply,
	"NumpadDivide": C.kVK_ANSI_KeypadDivide, "NumpadEqual": C.kVK_ANSI_KeypadEquals,
	"NumpadEnter": C.kVK_ANSI_KeypadEnter,
}

var mediaKeys = map[string]int{
	"AudioVolumeUp":      C.NX_KEYTYPE_SOUND_UP,
	"AudioVolumeDown":    C.NX_KEYTYPE_SOUND_DOWN,
	"AudioVolumeMute":    C.NX_KEYTYPE_MUTE,
	"MediaPlayPause":     C.NX_KEYTYPE_PLAY,
	"MediaTrackNext":     C.NX_KEYTYPE_NEXT,
	"MediaTrackPrevious": C.NX_KEYTYPE_PREVIOUS,
}
