package pairing

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"time"

	"github.com/coinbaselarper/opendesk/host/internal/protocol"
)

const (
	requestTimeout    = 10 * time.Second
	longestRetryAfter = 10 * time.Minute
	maxResponseBytes  = 64 << 10
)

type apiError struct {
	status     int
	code       protocol.ApiErrorCode
	retryAfter time.Duration
}

func (e *apiError) Error() string {
	if e.code == "" {
		return fmt.Sprintf("server answered with status %d", e.status)
	}
	return fmt.Sprintf("server answered with status %d (%s)", e.status, e.code)
}

func (e *apiError) temporary() bool {
	return e.status >= http.StatusInternalServerError || e.status == http.StatusTooManyRequests
}

type api struct {
	server string
	client *http.Client
}

func newAPI(server string) api {
	return api{server: server, client: &http.Client{
		Timeout:       requestTimeout,
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}}
}

func (a api) create(
	ctx context.Context, hostToken string, request protocol.CreatePairingRequest,
) (protocol.CreatePairingResponse, error) {
	body, err := json.Marshal(request)
	if err != nil {
		return protocol.CreatePairingResponse{}, fmt.Errorf("encode pairing: %w", err)
	}
	data, err := a.send(ctx, http.MethodPost, "/api/pairings", hostToken, body)
	if err != nil {
		return protocol.CreatePairingResponse{}, err
	}
	return protocol.ParseCreatePairingResponse(data)
}

func (a api) status(ctx context.Context, pairingID, pollToken string) (protocol.PairingStatus, error) {
	data, err := a.send(ctx, http.MethodGet, "/api/pairings/"+pairingID, pollToken, nil)
	if err != nil {
		return protocol.PairingStatus{}, err
	}
	return protocol.ParsePairingStatus(data)
}

func (a api) send(ctx context.Context, method, path, bearer string, body []byte) ([]byte, error) {
	request, err := http.NewRequestWithContext(ctx, method, a.server+path, bytes.NewReader(body))
	if err != nil {
		return nil, fmt.Errorf("prepare request: %w", err)
	}
	request.Header.Set("Accept", "application/json")
	if body != nil {
		request.Header.Set("Content-Type", "application/json")
	}
	request.Header.Set("Authorization", "Bearer "+bearer)
	response, err := a.client.Do(request)
	if err != nil {
		return nil, fmt.Errorf("reach the server: %w", err)
	}
	data, err := io.ReadAll(io.LimitReader(response.Body, maxResponseBytes))
	if err := errors.Join(err, response.Body.Close()); err != nil {
		return nil, fmt.Errorf("read the server's answer: %w", err)
	}
	if response.StatusCode < 200 || response.StatusCode > 299 {
		code, parseErr := protocol.ParseApiError(data)
		if parseErr != nil {
			code = ""
		}
		return nil, &apiError{
			status: response.StatusCode, code: code, retryAfter: readRetryAfter(response.Header.Get("Retry-After")),
		}
	}
	return data, nil
}

func readRetryAfter(value string) time.Duration {
	seconds, err := strconv.Atoi(value)
	if err != nil || seconds < 0 {
		return 0
	}
	return min(time.Duration(seconds)*time.Second, longestRetryAfter)
}

func retryAfter(err error) time.Duration {
	var failure *apiError
	if errors.As(err, &failure) {
		return failure.retryAfter
	}
	return 0
}
