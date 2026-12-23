package timing

import (
	"encoding/json"
	"os"
	"testing"
	"time"
)

func TestEncodeMatchesFixtures(t *testing.T) {
	data, err := os.ReadFile("../../../shared/fixtures/timing.json")
	if err != nil {
		t.Fatal(err)
	}
	var cases []struct {
		Frame      uint32 `json:"frame"`
		CapturedAt uint32 `json:"capturedAt"`
		Bits       string `json:"bits"`
	}
	if err := json.Unmarshal(data, &cases); err != nil {
		t.Fatal(err)
	}
	for _, item := range cases {
		bits := Encode(item.Frame, time.UnixMilli(int64(item.CapturedAt)))
		for index, bit := range bits {
			if bit != (item.Bits[index] == '1') {
				t.Fatalf("frame %d differs at bit %d", item.Frame, index)
			}
		}
	}
}
