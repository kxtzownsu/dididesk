package trust

import (
	"crypto/hkdf"
	"crypto/hmac"
	"crypto/sha256"
	"fmt"
	"strings"
)

const derivedKeyLength = 32

func deriveKey(input []byte, salt, info string) ([]byte, error) {
	key, err := hkdf.Key(sha256.New, input, []byte(salt), info, derivedKeyLength)
	if err != nil {
		return nil, fmt.Errorf("derive key: %w", err)
	}
	return key, nil
}

func computeMAC(key []byte, parts ...string) []byte {
	hash := hmac.New(sha256.New, key)
	hash.Write([]byte(strings.Join(parts, "\n")))
	return hash.Sum(nil)
}

func matchesMAC(key []byte, proof string, parts ...string) bool {
	decoded, err := base64url.DecodeString(proof)
	return err == nil && hmac.Equal(decoded, computeMAC(key, parts...))
}
