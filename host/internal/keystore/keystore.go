package keystore

import "errors"

var (
	ErrNotFound   = errors.New("secret not found")
	ErrOtherBuild = errors.New("the secret belongs to another build of this app")
)

type Store interface {
	Get(name string) ([]byte, error)
	Set(name string, value []byte) error
	Delete(name string) error
}
