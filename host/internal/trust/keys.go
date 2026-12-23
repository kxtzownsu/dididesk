package trust

import (
	"crypto/ed25519"
	"crypto/rand"
	"crypto/sha256"
	"errors"

	"github.com/coinbaselarper/opendesk/host/internal/protocol"
)

var (
	ErrSeed      = errors.New("Ed25519 seed must be 32 bytes")
	ErrPublicKey = errors.New("Ed25519 public key must be 32 bytes")
)

type SigningKey struct{ private ed25519.PrivateKey }

func NewSigningKey() SigningKey {
	seed := make([]byte, ed25519.SeedSize)
	rand.Read(seed)
	return SigningKey{private: ed25519.NewKeyFromSeed(seed)}
}

func SigningKeyFromSeed(seed []byte) (SigningKey, error) {
	if len(seed) != ed25519.SeedSize {
		return SigningKey{}, ErrSeed
	}
	return SigningKey{private: ed25519.NewKeyFromSeed(seed)}, nil
}

func (k SigningKey) Seed() []byte { return k.private.Seed() }

func (k SigningKey) PublicKey() string {
	return base64url.EncodeToString(k.private[ed25519.SeedSize:])
}

func (k SigningKey) sign(message []byte) string {
	return base64url.EncodeToString(ed25519.Sign(k.private, message))
}

func Fingerprint(publicKey string) (string, error) {
	raw, err := base64url.DecodeString(publicKey)
	if err != nil || len(raw) != ed25519.PublicKeySize {
		return "", ErrPublicKey
	}
	digest := sha256.Sum256(raw)
	return protocol.PrintFingerprint(digest[:]), nil
}

func verifySignature(publicKey, signature string, message []byte) bool {
	key, err := base64url.DecodeString(publicKey)
	if err != nil || len(key) != ed25519.PublicKeySize {
		return false
	}
	decoded, err := base64url.DecodeString(signature)
	return err == nil && ed25519.Verify(key, message, decoded)
}
