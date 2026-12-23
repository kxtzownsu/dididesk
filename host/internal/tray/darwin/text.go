//go:build darwin

package darwin

import (
	"strings"
	"unicode"
	"unicode/utf8"
)

func printable(text string) string {
	visible := strings.Map(func(r rune) rune {
		switch {
		case unicode.Is(unicode.Bidi_Control, r):
			return -1
		case unicode.IsControl(r):
			return ' '
		default:
			return r
		}
	}, text)
	return strings.Join(strings.Fields(visible), " ")
}

func displayName(name string) string {
	shown := []rune(printable(name))
	switch {
	case len(shown) == 0:
		return "Unnamed"
	case len(shown) > nameLength:
		return string(shown[:nameLength-1]) + "…"
	default:
		return string(shown)
	}
}

func wrap(text string, width int) []string {
	var lines []string
	var line string
	for _, word := range strings.Fields(text) {
		switch {
		case line == "":
			line = word
		case utf8.RuneCountInString(line)+1+utf8.RuneCountInString(word) <= width:
			line += " " + word
		default:
			lines = append(lines, line)
			line = word
		}
	}
	if line != "" {
		lines = append(lines, line)
	}
	return lines
}
