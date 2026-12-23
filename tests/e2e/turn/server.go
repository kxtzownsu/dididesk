package main

import (
	"errors"
	"fmt"
	"net"

	"github.com/pion/turn/v5"
)

type relay struct {
	server *turn.Server
	gate   *gate
}

func startRelay(address net.IP, realm, secret string) (*relay, error) {
	listener, err := net.ListenPacket("udp4", "0.0.0.0:0")
	if err != nil {
		return nil, fmt.Errorf("listen for turn clients: %w", err)
	}
	gate := newGate(listener)
	server, err := turn.NewServer(turn.ServerConfig{
		Realm:       realm,
		AuthHandler: turn.LongTermTURNRESTAuthHandler(secret, nil),
		EventHandler: turn.EventHandler{
			OnAllocationCreated: func(client, _ net.Addr, _, user, _ string, _ net.Addr, _ int) {
				gate.assign(client, user)
			},
		},
		PacketConnConfigs: []turn.PacketConnConfig{{
			PacketConn: gate,
			RelayAddressGenerator: &turn.RelayAddressGeneratorStatic{
				RelayAddress: address,
				Address:      "0.0.0.0",
			},
		}},
	})
	if err != nil {
		return nil, errors.Join(fmt.Errorf("start turn server: %w", err), listener.Close())
	}
	return &relay{server: server, gate: gate}, nil
}

func (r *relay) port() (int, error) {
	address, ok := r.gate.LocalAddr().(*net.UDPAddr)
	if !ok {
		return 0, fmt.Errorf("turn listener has a %T address", r.gate.LocalAddr())
	}
	return address.Port, nil
}
