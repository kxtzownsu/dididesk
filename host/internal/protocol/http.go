package protocol

import (
	"regexp"

	"github.com/coinbaselarper/opendesk/host/internal/protocol/fields"
)

var pollTokenPattern = regexp.MustCompile(`^[A-Za-z0-9_-]{43}$`)

type ApiErrorCode string

const (
	ApiBadRequest   ApiErrorCode = "bad-request"
	ApiUnauthorized ApiErrorCode = "unauthorized"
	ApiForbidden    ApiErrorCode = "forbidden"
	ApiNotFound     ApiErrorCode = "not-found"
	ApiConflict     ApiErrorCode = "conflict"
	ApiExpired      ApiErrorCode = "expired"
	ApiRateLimited  ApiErrorCode = "rate-limited"
	ApiInternal     ApiErrorCode = "internal"
)

type CreatePairingRequest struct {
	MachineID string   `json:"machineId"`
	Lookup    string   `json:"lookup"`
	HostKey   string   `json:"hostKey"`
	Name      string   `json:"name"`
	Platform  Platform `json:"platform"`
	HostProof string   `json:"hostProof"`
}

type CreatePairingResponse struct {
	PairingID string
	PollToken string
}

type PairingClaim struct {
	MachineID  string
	IssuerKey  string
	IssuerKind IssuerKind
	Proof      string
}

type PairingStatus struct{ Claim *PairingClaim }

func ParseCreatePairingResponse(data []byte) (CreatePairingResponse, error) {
	r, err := fields.Open(data)
	if err != nil {
		return CreatePairingResponse{}, err
	}
	response := CreatePairingResponse{
		PairingID: ReadID(r, "pairingId"),
		PollToken: r.Match("pollToken", pollTokenPattern),
	}
	return response, r.Err()
}

func ParsePairingStatus(data []byte) (PairingStatus, error) {
	r, err := fields.Open(data)
	if err != nil {
		return PairingStatus{}, err
	}
	if fields.OneOf(r, "status", "pending", "claimed") != "claimed" {
		return PairingStatus{}, r.Err()
	}
	claim := &PairingClaim{
		MachineID:  ReadID(r, "machineId"),
		IssuerKey:  ReadPublicKey(r, "issuerKey"),
		IssuerKind: readIssuerKind(r, "issuerKind"),
		Proof:      readDigest(r, "claimProof"),
	}
	return PairingStatus{Claim: claim}, r.Err()
}

func ParseApiError(data []byte) (ApiErrorCode, error) {
	r, err := fields.Open(data)
	if err != nil {
		return "", err
	}
	detail := r.Object("error")
	code := fields.OneOf(detail, "code", ApiBadRequest, ApiUnauthorized, ApiForbidden, ApiNotFound,
		ApiConflict, ApiExpired, ApiRateLimited, ApiInternal)
	r.Adopt("error", detail)
	return code, r.Err()
}
