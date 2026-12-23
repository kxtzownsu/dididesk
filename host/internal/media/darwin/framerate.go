//go:build darwin

package darwin

type latestFrameRate chan int

func newLatestFrameRate() latestFrameRate { return make(latestFrameRate, 1) }

func (l latestFrameRate) set(fps int) {
	select {
	case <-l:
	default:
	}
	l <- fps
}
