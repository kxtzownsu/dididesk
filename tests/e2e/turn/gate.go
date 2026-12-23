package main

import (
	"net"
	"sync"
)

type gate struct {
	net.PacketConn

	lock    sync.Mutex
	off     bool
	owners  map[string]string
	revoked map[string]bool
}

func newGate(conn net.PacketConn) *gate {
	return &gate{PacketConn: conn, owners: map[string]string{}, revoked: map[string]bool{}}
}

func (g *gate) switchTo(on bool) {
	g.lock.Lock()
	defer g.lock.Unlock()
	g.off = !on
}

func (g *gate) assign(client net.Addr, user string) {
	g.lock.Lock()
	defer g.lock.Unlock()
	g.owners[client.String()] = user
}

func (g *gate) revoke(user string) {
	g.lock.Lock()
	defer g.lock.Unlock()
	g.revoked[user] = true
}

func (g *gate) blocks(client net.Addr) bool {
	g.lock.Lock()
	defer g.lock.Unlock()
	return g.off || g.revoked[g.owners[client.String()]]
}

func (g *gate) ReadFrom(buffer []byte) (int, net.Addr, error) {
	for {
		length, client, err := g.PacketConn.ReadFrom(buffer)
		if err != nil || !g.blocks(client) {
			return length, client, err
		}
	}
}

func (g *gate) WriteTo(data []byte, client net.Addr) (int, error) {
	if g.blocks(client) {
		return len(data), nil
	}
	return g.PacketConn.WriteTo(data, client)
}
