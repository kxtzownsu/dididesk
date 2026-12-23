//go:build unix

package config

import (
	"errors"
	"fmt"
	"os"
	"syscall"
)

func lockFile(path string) (release func() error, err error) {
	file, err := os.OpenFile(path, os.O_CREATE|os.O_RDWR, privateFile)
	if err != nil {
		return nil, fmt.Errorf("open lock file: %w", err)
	}
	err = syscall.Flock(int(file.Fd()), syscall.LOCK_EX|syscall.LOCK_NB)
	if errors.Is(err, syscall.EWOULDBLOCK) {
		return nil, errors.Join(ErrRunning, file.Close())
	}
	if err != nil {
		return nil, errors.Join(fmt.Errorf("lock the config folder: %w", err), file.Close())
	}
	return file.Close, nil
}
