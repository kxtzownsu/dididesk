package protocol

import (
	"encoding/json"
	"os"
	"path/filepath"
	"reflect"
	"testing"
)

func readFixture(t *testing.T, name string, target any) {
	t.Helper()
	data, err := os.ReadFile(filepath.Join("../../../shared/fixtures", name))
	if err != nil {
		t.Fatal(err)
	}
	if err := json.Unmarshal(data, target); err != nil {
		t.Fatal(err)
	}
}

func assertRoundTrips(t *testing.T, documents []json.RawMessage, parse func([]byte) (Message, error)) {
	t.Helper()
	if len(documents) == 0 {
		t.Fatal("no fixtures")
	}
	for _, document := range documents {
		message, err := parse(document)
		if err != nil {
			t.Fatalf("%s: %v", document, err)
		}
		encoded, err := Encode(message)
		if err != nil {
			t.Fatal(err)
		}
		var want, got any
		if err := json.Unmarshal(document, &want); err != nil {
			t.Fatal(err)
		}
		if err := json.Unmarshal(encoded, &got); err != nil {
			t.Fatal(err)
		}
		if !reflect.DeepEqual(want, got) {
			t.Fatalf("%s became %s", document, encoded)
		}
	}
}

func assertRefused(t *testing.T, documents []json.RawMessage, parse func([]byte) (Message, error)) {
	t.Helper()
	if len(documents) == 0 {
		t.Fatal("no invalid fixtures")
	}
	for _, document := range documents {
		if message, err := parse(document); err == nil {
			t.Errorf("%.80s was accepted as %T", document, message)
		}
	}
}
