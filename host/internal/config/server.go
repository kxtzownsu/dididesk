package config

import (
	"errors"
	"net"
	"net/url"
	"strings"
)

var ErrServer = errors.New("server must be an address like https://desk.example.com, without a path")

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
	port := address.Port()
	switch {
	case port != "" && port != defaultPort:
		host = net.JoinHostPort(host, port)
	case strings.Contains(host, ":"):
		host = "[" + host + "]"
	}
	return address.Scheme + "://" + host, nil
}
