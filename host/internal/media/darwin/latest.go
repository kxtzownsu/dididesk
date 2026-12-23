//go:build darwin

package darwin

type latest[T any] chan T

func newLatest[T any]() latest[T] { return make(latest[T], 1) }

func (l latest[T]) set(value T) {
	select {
	case <-l:
	default:
	}
	l <- value
}
