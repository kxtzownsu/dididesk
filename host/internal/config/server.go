package config

import (
	"errors"
	"net"
	"net/url"
	"strings"
)

var (
	ErrServer         = errors.New("server must be an address like https://desk.example.com, without a path")
	ErrInsecureServer = errors.New("server must use https, plain http works only for this computer itself")
)

func ParseTypedServer(text string) (string, error) {
	text = strings.TrimSpace(text)
	if !strings.Contains(text, "://") {
		text = "https://" + text
	}
	return ParseServer(text)
}

func ParseServer(text string) (string, error) {
	address, err := url.Parse(strings.TrimSpace(text))
	if err != nil || address.Hostname() == "" || address.User != nil || address.RawQuery != "" ||
		address.Fragment != "" || strings.Trim(address.Path, "/") != "" {
		return "", ErrServer
	}
	defaultPort, ok := map[string]string{"https": "443", "http": "80"}[address.Scheme]
	if !ok {
		return "", ErrServer
	}
	host := strings.ToLower(address.Hostname())
	if address.Scheme == "http" && !isLoopback(host) {
		return "", ErrInsecureServer
	}
	port := address.Port()
	switch {
	case port != "" && port != defaultPort:
		host = net.JoinHostPort(host, port)
	case strings.Contains(host, ":"):
		host = "[" + host + "]"
	}
	return address.Scheme + "://" + host, nil
}

func isLoopback(host string) bool { return host == "localhost" || net.ParseIP(host).IsLoopback() }
