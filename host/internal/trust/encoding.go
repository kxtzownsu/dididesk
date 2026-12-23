package trust

import (
	"crypto/rand"
	"encoding/base64"
)

var base64url = base64.RawURLEncoding.Strict()

func RandomID() string { return randomText(16) }

func RandomChallenge() string { return randomText(32) }

func randomText(length int) string {
	random := make([]byte, length)
	rand.Read(random)
	return base64url.EncodeToString(random)
}
