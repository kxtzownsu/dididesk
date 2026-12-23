package fields

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"regexp"
	"slices"
	"unicode/utf16"
)

var ErrNotObject = errors.New("expected a JSON object")

type Reader struct {
	values map[string]json.RawMessage
	err    error
}

func Open(data []byte) (*Reader, error) {
	reader := &Reader{}
	if err := json.Unmarshal(data, &reader.values); err != nil || reader.values == nil {
		return nil, ErrNotObject
	}
	return reader, nil
}

func (r *Reader) Err() error { return r.err }

func (r *Reader) Fail(name, reason string) {
	if r.err == nil {
		r.err = fmt.Errorf("field %q %s", name, reason)
	}
}

func (r *Reader) Has(name string) bool {
	_, ok := r.values[name]
	return ok
}

func (r *Reader) Present(name string) bool {
	value, ok := r.values[name]
	return ok && !isNull(value)
}

func (r *Reader) Bool(name string) bool { return decode[bool](r, name) }

func (r *Reader) Number(name string) float64 { return decode[float64](r, name) }

func (r *Reader) Integer(name string, low, high int64) int64 {
	value := r.Number(name)
	if value != math.Trunc(value) || value < float64(low) || value > float64(high) {
		r.Fail(name, "is not an integer in range")
		return 0
	}
	return int64(value)
}

func (r *Reader) String(name string) string { return decode[string](r, name) }

func (r *Reader) StringUpTo(name string, limit int) string {
	value := r.String(name)
	if Length(value) > limit {
		r.Fail(name, "is too long")
	}
	return value
}

func (r *Reader) Match(name string, pattern *regexp.Regexp) string {
	value := r.String(name)
	if !pattern.MatchString(value) {
		r.Fail(name, "is malformed")
	}
	return value
}

func (r *Reader) Object(name string) *Reader {
	child, err := Open(r.values[name])
	if err != nil {
		r.Fail(name, "is not an object")
		return &Reader{err: r.err}
	}
	return child
}

func (r *Reader) Objects(name string) []*Reader {
	items := decode[[]json.RawMessage](r, name)
	children := make([]*Reader, 0, len(items))
	for _, item := range items {
		child, err := Open(item)
		if err != nil {
			r.Fail(name, "contains something other than objects")
			return nil
		}
		children = append(children, child)
	}
	return children
}

func (r *Reader) Strings(name string) []string {
	items := decode[[]json.RawMessage](r, name)
	values := make([]string, 0, len(items))
	for _, item := range items {
		var value string
		if isNull(item) || json.Unmarshal(item, &value) != nil {
			r.Fail(name, "contains something other than strings")
			return nil
		}
		values = append(values, value)
	}
	return values
}

func (r *Reader) MatchEach(name string, pattern *regexp.Regexp) []string {
	values := r.Strings(name)
	if slices.ContainsFunc(values, func(value string) bool { return !pattern.MatchString(value) }) {
		r.Fail(name, "contains a malformed value")
	}
	return values
}

func (r *Reader) Adopt(name string, child *Reader) {
	if err := child.Err(); err != nil && r.err == nil {
		r.err = fmt.Errorf("field %q: %w", name, err)
	}
}

func OneOf[T ~string](r *Reader, name string, allowed ...T) T {
	value := T(r.String(name))
	if !slices.Contains(allowed, value) {
		r.Fail(name, "is not a known value")
	}
	return value
}

func EachOf[T ~string](r *Reader, name string, allowed ...T) []T {
	items := r.Strings(name)
	values := make([]T, 0, len(items))
	for _, item := range items {
		if !slices.Contains(allowed, T(item)) {
			r.Fail(name, "contains an unknown value")
			return nil
		}
		values = append(values, T(item))
	}
	return values
}

func Length(text string) int { return len(utf16.Encode([]rune(text))) }

func isNull(value json.RawMessage) bool { return bytes.Equal(bytes.TrimSpace(value), []byte("null")) }

func decode[T any](r *Reader, name string) T {
	var value T
	raw, ok := r.values[name]
	switch {
	case !ok:
		r.Fail(name, "is missing")
	case isNull(raw):
		r.Fail(name, "is null")
	case json.Unmarshal(raw, &value) != nil:
		r.Fail(name, "has the wrong type")
	}
	return value
}
