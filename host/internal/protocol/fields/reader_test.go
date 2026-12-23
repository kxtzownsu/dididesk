package fields

import "testing"

func TestReaderRejectsWrongShapes(t *testing.T) {
	cases := map[string]struct {
		document string
		read     func(*Reader)
	}{
		"missing":            {`{}`, func(r *Reader) { r.String("a") }},
		"null":               {`{"a":null}`, func(r *Reader) { r.String("a") }},
		"different case":     {`{"A":"x"}`, func(r *Reader) { r.String("a") }},
		"string for number":  {`{"a":"1"}`, func(r *Reader) { r.Number("a") }},
		"number for bool":    {`{"a":1}`, func(r *Reader) { r.Bool("a") }},
		"fraction":           {`{"a":1.5}`, func(r *Reader) { r.Integer("a", 0, 9) }},
		"out of range":       {`{"a":10}`, func(r *Reader) { r.Integer("a", 0, 9) }},
		"infinite":           {`{"a":1e999}`, func(r *Reader) { r.Number("a") }},
		"null in list":       {`{"a":["x",null]}`, func(r *Reader) { r.Strings("a") }},
		"number in objects":  {`{"a":[1]}`, func(r *Reader) { r.Objects("a") }},
		"unknown value":      {`{"a":"z"}`, func(r *Reader) { OneOf(r, "a", "x", "y") }},
		"unknown list value": {`{"a":["x","z"]}`, func(r *Reader) { EachOf(r, "a", "x", "y") }},
		"long text":          {`{"a":"abcd"}`, func(r *Reader) { r.StringUpTo("a", 3) }},
	}
	for name, item := range cases {
		t.Run(name, func(t *testing.T) {
			reader, err := Open([]byte(item.document))
			if err != nil {
				t.Fatal(err)
			}
			item.read(reader)
			if reader.Err() == nil {
				t.Fatal("accepted")
			}
		})
	}
}

func TestReaderAcceptsJavaScriptIntegers(t *testing.T) {
	reader, err := Open([]byte(`{"a":2.0,"b":1e1}`))
	if err != nil {
		t.Fatal(err)
	}
	if first, second := reader.Integer("a", 0, 9), reader.Integer("b", 0, 10); first != 2 || second != 10 {
		t.Fatalf("read %d and %d", first, second)
	}
	if reader.Err() != nil {
		t.Fatal(reader.Err())
	}
}

func TestOpenNeedsAnObject(t *testing.T) {
	for _, document := range []string{``, `null`, `[]`, `"x"`, `{`, `{} {}`} {
		if _, err := Open([]byte(document)); err == nil {
			t.Fatalf("accepted %q", document)
		}
	}
}

func TestLengthCountsLikeJavaScript(t *testing.T) {
	if Length("aé😀") != 4 {
		t.Fatal(Length("aé😀"))
	}
}
