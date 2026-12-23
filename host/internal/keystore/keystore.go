package keystore

import "errors"

var ErrNotFound = errors.New("secret not found")

type Store interface {
	Get(name string) ([]byte, error)
	Set(name string, value []byte) error
	Delete(name string) error
}
