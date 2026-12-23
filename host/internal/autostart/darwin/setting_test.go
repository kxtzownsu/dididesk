//go:build darwin

package darwin

import (
	"errors"
	"slices"
	"testing"

	"github.com/coinbaselarper/opendesk/host/internal/autostart"
)

type fakeService struct {
	current         status
	afterRegister   status
	afterUnregister status
	registerError   error
	unregisterError error
	calls           []string
}

func (f *fakeService) status() status { return f.current }

func (f *fakeService) register() error {
	f.calls = append(f.calls, "register")
	f.current = f.afterRegister
	return f.registerError
}

func (f *fakeService) unregister() error {
	f.calls = append(f.calls, "unregister")
	f.current = f.afterUnregister
	return f.unregisterError
}

func TestEnabledReflectsTheStatus(t *testing.T) {
	for _, test := range []struct {
		status  status
		enabled bool
		err     error
	}{
		{statusEnabled, true, nil},
		{statusNotRegistered, false, nil},
		{statusNotFound, false, nil},
		{statusRequiresApproval, false, autostart.ErrRequiresApproval},
	} {
		setting := &Setting{service: &fakeService{current: test.status}}
		enabled, err := setting.Enabled()
		if enabled != test.enabled || !errors.Is(err, test.err) {
			t.Errorf("status %d: %v, %v", test.status, enabled, err)
		}
	}
}

func TestSetEnabled(t *testing.T) {
	refused := errors.New("refused")
	for _, test := range []struct {
		name    string
		service fakeService
		enable  bool
		calls   []string
		err     error
	}{
		{"register", fakeService{current: statusNotRegistered, afterRegister: statusEnabled},
			true, []string{"register"}, nil},
		{"register an app macOS has not seen", fakeService{current: statusNotFound, afterRegister: statusEnabled},
			true, []string{"register"}, nil},
		{"already on", fakeService{current: statusEnabled}, true, nil, nil},
		{"waiting for approval", fakeService{current: statusRequiresApproval},
			true, nil, autostart.ErrRequiresApproval},
		{"denied while registering",
			fakeService{current: statusNotRegistered, afterRegister: statusRequiresApproval, registerError: refused},
			true, []string{"register"}, autostart.ErrRequiresApproval},
		{"registered but not approved",
			fakeService{current: statusNotRegistered, afterRegister: statusRequiresApproval},
			true, []string{"register"}, autostart.ErrRequiresApproval},
		{"register fails",
			fakeService{current: statusNotRegistered, afterRegister: statusNotRegistered, registerError: refused},
			true, []string{"register"}, refused},
		{"unregister", fakeService{current: statusEnabled}, false, []string{"unregister"}, nil},
		{"withdraw a pending approval", fakeService{current: statusRequiresApproval},
			false, []string{"unregister"}, nil},
		{"already off", fakeService{current: statusNotRegistered}, false, nil, nil},
		{"never seen", fakeService{current: statusNotFound}, false, nil, nil},
		{"unregister fails", fakeService{current: statusEnabled, unregisterError: refused},
			false, []string{"unregister"}, refused},
	} {
		t.Run(test.name, func(t *testing.T) {
			fake := test.service
			err := (&Setting{service: &fake}).SetEnabled(test.enable)
			if !errors.Is(err, test.err) {
				t.Errorf("error %v, want %v", err, test.err)
			}
			if !slices.Equal(fake.calls, test.calls) {
				t.Errorf("calls %v, want %v", fake.calls, test.calls)
			}
		})
	}
}
