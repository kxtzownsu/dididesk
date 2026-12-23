package session

import (
	"slices"
	"strings"

	"github.com/pion/webrtc/v4"
)

func acceptsVideo(answer webrtc.SessionDescription) bool {
	parsed, err := answer.Unmarshal()
	if err != nil {
		return false
	}
	for _, section := range parsed.MediaDescriptions {
		if section.MediaName.Media != "video" || section.MediaName.Port.Value == 0 {
			continue
		}
		for _, attribute := range section.Attributes {
			codec := strings.Fields(attribute.Value)
			if attribute.Key == "rtpmap" && slices.ContainsFunc(codec, isH264) {
				return true
			}
		}
	}
	return false
}

func isH264(name string) bool { return strings.HasPrefix(strings.ToUpper(name), "H264/") }
