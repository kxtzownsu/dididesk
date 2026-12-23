package protocol

import (
	"encoding/json"
	"errors"
	"fmt"

	"github.com/coinbaselarper/opendesk/host/internal/protocol/fields"
)

var ErrTooLarge = errors.New("message is too large")

type Message interface{ Type() string }

type parsers map[string]func(*fields.Reader) Message

func Encode(message Message) ([]byte, error) {
	body, err := json.Marshal(message)
	if err != nil {
		return nil, fmt.Errorf("encode %s: %w", message.Type(), err)
	}
	encoded := fmt.Appendf(nil, `{"type":%q`, message.Type())
	if len(body) > len("{}") {
		encoded = append(encoded, ',')
	}
	encoded = append(encoded, body[1:]...)
	if len(encoded) > MaxMessageBytes {
		return nil, fmt.Errorf("encode %s: %w", message.Type(), ErrTooLarge)
	}
	return encoded, nil
}

func (p parsers) parse(data []byte) (Message, error) {
	if len(data) > MaxMessageBytes {
		return nil, ErrTooLarge
	}
	reader, err := fields.Open(data)
	if err != nil {
		return nil, err
	}
	kind := reader.String("type")
	if err := reader.Err(); err != nil {
		return nil, err
	}
	parse, ok := p[kind]
	if !ok {
		return nil, errors.New("unknown message type")
	}
	message := parse(reader)
	if err := reader.Err(); err != nil {
		return nil, fmt.Errorf("invalid %s: %w", kind, err)
	}
	return message, nil
}
