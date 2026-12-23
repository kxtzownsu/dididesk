//go:build darwin

package darwin

import (
	"math"
	"slices"
	"sync"
	"testing"
	"testing/synctest"
	"time"

	"github.com/coinbaselarper/opendesk/host/internal/media"
	"github.com/coinbaselarper/opendesk/host/internal/media/darwin/decoder"
)

const encodingTime = 6 * time.Millisecond

type modelEncoder struct {
	bytes func(shown *surface, repeats int) int

	mutex    sync.Mutex
	encoded  []modelEncode
	repeated int
}

type modelEncode struct {
	picture *surface
	started time.Time
}

func (m *modelEncoder) history() []modelEncode {
	m.mutex.Lock()
	defer m.mutex.Unlock()
	return slices.Clone(m.encoded)
}

func (m *modelEncoder) count() int { return len(m.history()) }

func (m *modelEncoder) remember(shown *surface) int {
	m.mutex.Lock()
	defer m.mutex.Unlock()
	if len(m.encoded) > 0 && m.encoded[len(m.encoded)-1].picture == shown {
		m.repeated++
	} else {
		m.repeated = 0
	}
	m.encoded = append(m.encoded, modelEncode{picture: shown, started: time.Now()})
	return m.repeated
}

func (m *modelEncoder) encode(shown *surface, forced bool) (accessUnit, error) {
	repeats := m.remember(shown)
	time.Sleep(encodingTime)
	return accessUnit{data: make([]byte, m.bytes(shown, repeats)), keyframe: forced}, nil
}

func (m *modelEncoder) setRate(int, int) error { return nil }

func (m *modelEncoder) close() {}

func startModel(t *testing.T, bytes func(shown *surface, repeats int) int) (*fakeMac, *source, *modelEncoder) {
	t.Helper()
	mac, model := newFakeMac(), &modelEncoder{bytes: bytes}
	started := mac.source()
	started.newEncoder = func(encoderSettings) (videoEncoder, error) { return model, nil }
	if err := started.Start(t.Context(), hd, func(media.Frame) {}); err != nil {
		t.Fatal(err)
	}
	return mac, started, model
}

func neverConverging(*surface, int) int { return 20_000 }

func TestStillScreenIsRefinedForABoundedTime(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		mac, source, model := startModel(t, neverConverging)
		defer mustClose(t, source)
		mac.show(t)
		time.Sleep(4 * time.Second)
		refined := model.count()
		if refined < 30 {
			t.Fatalf("a changed picture was encoded only %d times", refined)
		}
		time.Sleep(time.Minute)
		if model.count() != refined {
			t.Fatal("a still screen keeps the encoder busy")
		}
	})
}

func TestRefiningStopsOnceThePictureHasSettled(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		const refining = 10
		mac, source, model := startModel(t, func(_ *surface, repeats int) int {
			if repeats < refining {
				return 5_000
			}
			return 100
		})
		defer mustClose(t, source)
		mac.show(t)
		time.Sleep(10 * time.Second)
		settling := int(settledFor/frameInterval(hd.FPS)) + 2
		if got := model.count(); got < refining || got > refining+settling {
			t.Fatalf("encoded %d times for a picture that settles after %d", got, refining)
		}
	})
}

func TestSkippedRepeatsWhileRepayingAKeyframeAreNotTakenAsSettled(t *testing.T) {
	now, speed := time.Now(), rate{kbps: 6000, fps: 60}
	var refining refinement
	refining.changed(500_000, speed, now)
	for range 36 {
		now = now.Add(frameInterval(60))
		refining.repeated(85, speed, now)
	}
	if !refining.wanted(now) {
		t.Fatal("gave up while the encoder was still paying for the keyframe")
	}
	for range 60 {
		now = now.Add(frameInterval(60))
		refining.repeated(85, speed, now)
	}
	if refining.wanted(now) {
		t.Fatal("kept refining a settled picture")
	}
}

func TestBlinkingCaretKeepsTheEncoderMostlyIdle(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		pictures := 0
		var latest *surface
		mac, source, model := startModel(t, func(shown *surface, _ int) int {
			if shown != latest {
				latest = shown
				pictures++
			}
			if pictures == 1 {
				return 20_000
			}
			return 300
		})
		defer mustClose(t, source)
		blink := func(times int) {
			for range times {
				mac.show(t)
				time.Sleep(500 * time.Millisecond)
			}
		}
		blink(10)
		before := model.count()
		blink(20)
		if perBlink := (model.count() - before) / 20; perBlink > 1+touchUpIntervals {
			t.Fatalf("each blink costs %d encodes", perBlink)
		}
	})
}

func TestRefiningYieldsToNewPictures(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		mac, source, model := startModel(t, neverConverging)
		defer mustClose(t, source)
		mac.show(t)
		for offset := range 60 {
			time.Sleep(200*time.Millisecond + time.Duration(offset)*time.Millisecond)
			shownAt := time.Now()
			mac.show(t)
			time.Sleep(2 * encodingTime)
			encoded := model.history()
			first := len(encoded) - 1
			for first > 0 && encoded[first-1].picture == encoded[first].picture {
				first--
			}
			if waited := encoded[first].started.Sub(shownAt); waited < 0 || waited > encodingTime {
				t.Fatalf("a new picture waited %v", waited)
			}
		}
	})
}

func TestRefiningStaysOutOfTheWayOfVideo(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		mac, source, model := startModel(t, neverConverging)
		defer mustClose(t, source)
		const shown = 90
		for range shown {
			mac.show(t)
			time.Sleep(time.Second / 15)
		}
		if model.count() != shown {
			t.Fatalf("%d pictures were encoded %d times", shown, model.count())
		}
	})
}

func paintGlyphs(size media.Size) ([]byte, func(pixels []byte, stride int)) {
	const glyph = 3
	luma := make([]byte, area(size))
	for y := range size.Height {
		for x := range size.Width {
			seed := uint32(x/glyph)*2654435761 ^ uint32(y/glyph)*2246822519
			seed ^= seed >> 15
			seed *= 3266489917
			luma[y*size.Width+x] = 235
			if y/glyph%6 < 4 && seed>>28 < 5 {
				luma[y*size.Width+x] = 16
			}
		}
	}
	return luma, func(pixels []byte, stride int) {
		for y := range size.Height {
			for x := range size.Width {
				shade := byte(255)
				if luma[y*size.Width+x] == 16 {
					shade = 0
				}
				offset := y*stride + 4*x
				pixels[offset], pixels[offset+1], pixels[offset+2], pixels[offset+3] = shade, shade, shade, 255
			}
		}
	}
}

func signalToNoise(want, got []byte) float64 {
	var squares float64
	for index := range want {
		difference := float64(want[index]) - float64(got[index])
		squares += difference * difference
	}
	return 10 * math.Log10(219*219*float64(len(want))/squares)
}

func TestStillTextBecomesSharp(t *testing.T) {
	for name, profile := range map[string]media.Profile{"high": media.ProfileHigh, "baseline": media.ProfileBaseline} {
		t.Run(name, func(t *testing.T) {
			mac := newFakeMac()
			mac.display = media.Size{Width: 1920, Height: 1080}
			started, recorded := mac.source(), &recorder{}
			started.newEncoder = newEncoder
			config := media.Config{FPS: 60, BitrateKbps: 6000, Profile: profile}
			if err := started.Start(t.Context(), config, recorded.deliver); err != nil {
				t.Fatal(err)
			}
			want, draw := paintGlyphs(mac.display)
			mac.showPainted(t, draw)
			time.Sleep(4 * time.Second)
			settled := recorded.count()
			time.Sleep(time.Second)
			mustClose(t, started)
			if recorded.count() != settled {
				t.Fatal("refining did not stop")
			}
			decoding := decoder.New()
			defer decoding.Close()
			var first, last float64
			for index, frame := range recorded.since(0) {
				picture, err := decoding.Decode(frame.Data)
				if err != nil {
					t.Fatal(err)
				}
				last = signalToNoise(want, picture.Luma)
				if index == 0 {
					first = last
				}
			}
			t.Logf("%.1f dB at first, %.1f dB after %d frames", first, last, settled)
			if last < first+6 || last < 36 {
				t.Fatalf("text went from %.1f dB to only %.1f dB", first, last)
			}
		})
	}
}
