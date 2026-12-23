package quietlog

import (
	"bytes"
	"context"
	"log/slog"
	"strings"
	"testing"
	"time"
)

func TestRepeatedMessagesAreLimitedAndCounted(t *testing.T) {
	var output bytes.Buffer
	handler := New(slog.NewTextHandler(&output, &slog.HandlerOptions{Level: slog.LevelDebug}))
	start := time.Unix(1_800_000_000, 0)
	write := func(handler slog.Handler, level slog.Level, message string, at time.Time) {
		t.Helper()
		if err := handler.Handle(context.Background(), slog.NewRecord(at, level, message, 0)); err != nil {
			t.Fatal(err)
		}
	}
	for index := range 500 {
		derived := handler.WithAttrs([]slog.Attr{slog.Int("session", index)})
		write(derived, slog.LevelWarn, "ignored", start)
		write(derived, slog.LevelDebug, "detail", start)
	}
	write(handler, slog.LevelError, "something else", start)
	write(handler, slog.LevelWarn, "ignored", start.Add(window))
	text := output.String()
	for message, want := range map[string]int{
		"msg=ignored": maxPerWindow + 1, "msg=detail": 500, `msg="something else"`: 1, "skippedBefore=490": 1,
	} {
		if got := strings.Count(text, message); got != want {
			t.Errorf("%s appears %d times instead of %d", message, got, want)
		}
	}
}
