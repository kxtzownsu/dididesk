package config

import (
	"errors"
	"fmt"
	"os"
	"syscall"
)

const errSharingViolation syscall.Errno = 32

func lockFile(path string) (release func() error, err error) {
	name, err := syscall.UTF16PtrFromString(path)
	if err != nil {
		return nil, fmt.Errorf("open lock file: %w", err)
	}
	const exclusive = 0
	handle, err := syscall.CreateFile(name, syscall.GENERIC_READ|syscall.GENERIC_WRITE, exclusive, nil,
		syscall.OPEN_ALWAYS, syscall.FILE_ATTRIBUTE_NORMAL, 0)
	if errors.Is(err, errSharingViolation) {
		return nil, ErrRunning
	}
	if err != nil {
		return nil, fmt.Errorf("lock the config folder: %w", err)
	}
	return os.NewFile(uintptr(handle), path).Close, nil
}
