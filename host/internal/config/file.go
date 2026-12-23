package config

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
)

const (
	privateFile   = 0o600
	privateFolder = 0o700
)

func WriteFile(path string, value any) error {
	data, err := json.MarshalIndent(value, "", "  ")
	if err != nil {
		return fmt.Errorf("encode %s: %w", filepath.Base(path), err)
	}
	if err := os.MkdirAll(filepath.Dir(path), privateFolder); err != nil {
		return fmt.Errorf("create config folder: %w", err)
	}
	draft, err := os.CreateTemp(filepath.Dir(path), "."+filepath.Base(path)+"-*")
	if err != nil {
		return fmt.Errorf("create draft of %s: %w", filepath.Base(path), err)
	}
	err = errors.Join(fill(draft, append(data, '\n')), draft.Close())
	if err == nil {
		err = os.Rename(draft.Name(), path)
	}
	if err != nil {
		return errors.Join(fmt.Errorf("save %s: %w", filepath.Base(path), err), os.Remove(draft.Name()))
	}
	return nil
}

func ReadFile(path string, target any) error {
	data, err := os.ReadFile(path)
	if err != nil {
		return fmt.Errorf("read %s: %w", filepath.Base(path), err)
	}
	if err := json.Unmarshal(data, target); err != nil {
		return fmt.Errorf("%s is damaged: %w", path, err)
	}
	return nil
}

func RemoveFile(path string) error {
	if err := os.Remove(path); err != nil && !errors.Is(err, fs.ErrNotExist) {
		return fmt.Errorf("remove %s: %w", filepath.Base(path), err)
	}
	return nil
}

func fill(draft *os.File, data []byte) error {
	if err := draft.Chmod(privateFile); err != nil {
		return err
	}
	if _, err := draft.Write(data); err != nil {
		return err
	}
	return draft.Sync()
}
