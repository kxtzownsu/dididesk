package protocol

import (
	"encoding/hex"
	"testing"
)

func TestPointerFixtures(t *testing.T) {
	var fixture struct {
		Packets []struct {
			Packet struct {
				Kind     string `json:"kind"`
				Sequence uint32 `json:"sequence"`
				X        uint16 `json:"x"`
				Y        uint16 `json:"y"`
				TotalX   int32  `json:"totalX"`
				TotalY   int32  `json:"totalY"`
			} `json:"packet"`
			Hex string `json:"hex"`
		} `json:"packets"`
		Invalid  []string `json:"invalid"`
		Ordering []struct {
			Sequence uint32 `json:"sequence"`
			Last     uint32 `json:"last"`
			Newer    bool   `json:"newer"`
		} `json:"ordering"`
	}
	readFixture(t, "pointer.json", &fixture)
	if len(fixture.Packets) == 0 || len(fixture.Invalid) == 0 || len(fixture.Ordering) == 0 {
		t.Fatal("no fixtures")
	}
	for _, item := range fixture.Packets {
		var want PointerPacket = RelativePointer{item.Packet.Sequence, item.Packet.TotalX, item.Packet.TotalY}
		encoded := RelativePointer{item.Packet.Sequence, item.Packet.TotalX, item.Packet.TotalY}.Encode()
		if item.Packet.Kind == "absolute" {
			packet := AbsolutePointer{item.Packet.Sequence, Position{item.Packet.X, item.Packet.Y}}
			want, encoded = packet, packet.Encode()
		}
		if hex.EncodeToString(encoded) != item.Hex {
			t.Errorf("%+v encoded to %x", want, encoded)
		}
		data, err := hex.DecodeString(item.Hex)
		if err != nil {
			t.Fatal(err)
		}
		if packet, err := DecodePointer(data); err != nil || packet != want {
			t.Errorf("%s decoded to %+v, %v", item.Hex, packet, err)
		}
	}
	for _, text := range fixture.Invalid {
		data, err := hex.DecodeString(text)
		if err != nil {
			t.Fatal(err)
		}
		if packet, err := DecodePointer(data); err == nil {
			t.Errorf("%q decoded to %+v", text, packet)
		}
	}
	for _, item := range fixture.Ordering {
		if IsNewer(item.Sequence, item.Last) != item.Newer {
			t.Errorf("order of %d after %d is wrong", item.Sequence, item.Last)
		}
	}
}
