//go:build darwin

package darwin

import "context"

func await[T any](ctx context.Context, call func() (T, error), abandon func(T)) (T, error) {
	type outcome struct {
		value T
		err   error
	}
	outcomes := make(chan outcome)
	go func() {
		value, err := call()
		select {
		case outcomes <- outcome{value: value, err: err}:
		case <-ctx.Done():
			if err == nil {
				abandon(value)
			}
		}
	}()
	select {
	case finished := <-outcomes:
		return finished.value, finished.err
	case <-ctx.Done():
		var none T
		return none, ctx.Err()
	}
}

func awaitDone(ctx context.Context, call func() error) error {
	_, err := await(ctx, func() (struct{}, error) { return struct{}{}, call() }, func(struct{}) {})
	return err
}
