package main

import (
	"fmt"

	"github.com/coinbaselarper/opendesk/host/internal/platform"
)

func main() {
	fmt.Println("opendesk-host", platform.New().Name())
}
