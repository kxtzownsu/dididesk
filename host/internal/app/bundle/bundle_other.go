//go:build !darwin

package bundle

func Contains() (bool, error) { return false, nil }
