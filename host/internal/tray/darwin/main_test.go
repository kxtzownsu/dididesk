//go:build darwin

package darwin

import (
	"os"
	"testing"
)

var mainThreadWork = make(chan func())

func TestMain(m *testing.M) {
	if os.Getenv(bundledIconProbe) != "" {
		printBundledIcons()
		os.Exit(0)
	}
	finished := make(chan int)
	go func() { finished <- m.Run() }()
	for {
		select {
		case work := <-mainThreadWork:
			work()
		case code := <-finished:
			os.Exit(code)
		}
	}
}

func onMain(work func()) {
	done := make(chan struct{})
	mainThreadWork <- func() {
		defer close(done)
		work()
	}
	<-done
}
