package main

import (
	"fmt"

	"github.com/lucideproxy/opendesk/host/internal/platform"
)

func main() {
	fmt.Println("dididesk-host", platform.New().Name())
}
