package main

import (
	"fmt"

	"github.com/lucideproxy/dididesk/host/internal/platform"
)

func main() {
	fmt.Println("dididesk-host", platform.New().Name())
}
