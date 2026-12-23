package protocol

import (
	"encoding/json"
	"testing"
)

func TestControlFixtures(t *testing.T) {
	var fixture struct {
		FromViewer        []json.RawMessage `json:"fromViewer"`
		FromHost          []json.RawMessage `json:"fromHost"`
		InvalidFromViewer []json.RawMessage `json:"invalidFromViewer"`
		InvalidFromHost   []json.RawMessage `json:"invalidFromHost"`
	}
	readFixture(t, "control.json", &fixture)
	assertRoundTrips(t, fixture.FromViewer, ParseControlFromViewer)
	assertRoundTrips(t, fixture.FromHost, ParseControlFromHost)
	assertRefused(t, fixture.InvalidFromViewer, ParseControlFromViewer)
	assertRefused(t, fixture.InvalidFromHost, ParseControlFromHost)
}
