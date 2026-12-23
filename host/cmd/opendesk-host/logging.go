package main

import (
	"io"
	"log/slog"
	"os"

	"github.com/coinbaselarper/opendesk/host/internal/config"
)

func openLog(request request) (log *slog.Logger, closeLog func() error) {
	level := &slog.HandlerOptions{Level: request.logLevel}
	if request.command != commandRun || request.options.Headless {
		return slog.New(slog.NewTextHandler(os.Stderr, level)), func() error { return nil }
	}
	file, err := openLogFile(request.options.Folder)
	if err != nil {
		log = slog.New(slog.NewTextHandler(os.Stderr, level))
		log.Warn("logging to the terminal only", "error", err)
		return log, func() error { return nil }
	}
	return slog.New(slog.NewTextHandler(io.MultiWriter(file, os.Stderr), level)), file.Close
}

func openLogFile(folder config.Folder) (*os.File, error) {
	path, err := folder.LogPath()
	if err != nil {
		return nil, err
	}
	return config.OpenLog(path)
}
