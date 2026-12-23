package config

import (
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"runtime"
)

const maxLogBytes = 5 << 20

func (f Folder) LogPath() (string, error) {
	if runtime.GOOS != "darwin" {
		return filepath.Join(string(f), "host.log"), nil
	}
	home, err := os.UserHomeDir()
	if err != nil {
		return "", fmt.Errorf("find the log folder: %w", err)
	}
	return filepath.Join(home, "Library", "Logs", "OpenDesk", "host.log"), nil
}

func OpenLog(path string) (*os.File, error) {
	if err := os.MkdirAll(filepath.Dir(path), privateFolder); err != nil {
		return nil, fmt.Errorf("create the log folder: %w", err)
	}
	info, err := os.Stat(path)
	if err != nil && !errors.Is(err, fs.ErrNotExist) {
		return nil, fmt.Errorf("check the log: %w", err)
	}
	if err == nil && info.Size() > maxLogBytes {
		if err := os.Rename(path, path+".old"); err != nil {
			return nil, fmt.Errorf("rotate the log: %w", err)
		}
	}
	return OpenForAppending(path)
}

func OpenForAppending(path string) (*os.File, error) {
	file, err := os.OpenFile(path, os.O_CREATE|os.O_APPEND|os.O_WRONLY, privateFile)
	if err != nil {
		return nil, fmt.Errorf("open %s: %w", filepath.Base(path), err)
	}
	return file, nil
}
