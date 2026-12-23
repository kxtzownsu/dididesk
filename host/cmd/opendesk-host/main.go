package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"os"
	"os/signal"
	"runtime"
	"syscall"

	"github.com/coinbaselarper/opendesk/host/internal/app"
	"github.com/coinbaselarper/opendesk/host/internal/platform"
)

func init() { runtime.LockOSThread() }

func main() { os.Exit(start(os.Args[1:])) }

func start(arguments []string) int {
	request, err := parse(arguments, os.Stderr)
	if errors.Is(err, flag.ErrHelp) {
		return 0
	}
	if err != nil {
		fmt.Fprintln(os.Stderr, "opendesk-host:", err)
		return 2
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	if err := run(ctx, request, platform.New()); err != nil && !errors.Is(err, context.Canceled) {
		fmt.Fprintln(os.Stderr, "opendesk-host:", err)
		return 1
	}
	return 0
}

func run(ctx context.Context, request request, system platform.Platform) (err error) {
	log, closeLog := openLog(request)
	defer func() { err = errors.Join(err, closeLog()) }()
	request.options.Log, request.options.Output = log, os.Stdout
	switch request.command {
	case commandPair:
		return app.Pair(ctx, request.options, system)
	case commandStatus:
		return app.Status(request.options, system)
	case commandReset:
		return app.Reset(request.options, system)
	default:
		return app.NewHost(request.options, system).Run(ctx)
	}
}
