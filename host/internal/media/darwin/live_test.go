//go:build darwin && screencapture

package darwin

import (
	"testing"
	"time"

	displaydarwin "github.com/lucideproxy/opendesk/host/internal/display/darwin"
	"github.com/lucideproxy/opendesk/host/internal/media/darwin/decoder"
)

func TestLiveScreenCapture(t *testing.T) {
	if !screenCapturePermitted() {
		t.Fatal("grant Screen Recording to this terminal before running the live test")
	}
	recorded := &recorder{}
	source := NewScreenSource(displaydarwin.NewShared())
	if err := source.Start(t.Context(), hd, recorded.deliver); err != nil {
		t.Fatal(err)
	}
	recorded.waitForCount(t, 1)
	source.RequestKeyframe()
	recorded.waitForCount(t, 2)
	time.Sleep(time.Second)
	mustClose(t, source)
	assertNoFailure(t, source)
	decoding := decoder.New()
	defer decoding.Close()
	for _, frame := range recorded.since(0) {
		picture, err := decoding.Decode(frame.Data)
		if err != nil {
			t.Fatal(err)
		}
		if picture.Width != frame.Size.Width || picture.Height != frame.Size.Height {
			t.Fatalf("decoded %dx%d, want %v", picture.Width, picture.Height, frame.Size)
		}
	}
}
