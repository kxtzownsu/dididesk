package rehearsal

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"sync"
	"time"

	"github.com/lucideproxy/opendesk/host/internal/config"
	"github.com/lucideproxy/opendesk/host/internal/input"
)

type Event struct {
	Time   int64    `json:"time"`
	Type   string   `json:"type"`
	X      *float64 `json:"x,omitempty"`
	Y      *float64 `json:"y,omitempty"`
	DX     *float64 `json:"dx,omitempty"`
	DY     *float64 `json:"dy,omitempty"`
	Button *int     `json:"button,omitempty"`
	Code   string   `json:"code,omitempty"`
	Down   *bool    `json:"down,omitempty"`
	Text   string   `json:"text,omitempty"`
}

type Injector struct {
	stage *Stage
	lock  sync.Mutex
	file  *os.File
}

func (s *Stage) Injector(path string) (*Injector, error) {
	file, err := config.OpenForAppending(path)
	if err != nil {
		return nil, err
	}
	return &Injector{stage: s, file: file}, nil
}

func (i *Injector) MoveTo(x, y float64) error {
	i.stage.moveTo(x, y)
	return i.log(Event{Type: "move", X: &x, Y: &y})
}

func (i *Injector) MoveBy(dx, dy int) error {
	i.stage.moveBy(dx, dy)
	return i.log(Event{Type: "move-by", DX: new(float64(dx)), DY: new(float64(dy))})
}

func (i *Injector) Button(button input.Button, down bool) error {
	if down {
		i.stage.press()
	}
	return i.log(Event{Type: "button", Button: new(int(button)), Down: &down})
}

func (i *Injector) Wheel(dx, dy float64) error { return i.log(Event{Type: "wheel", DX: &dx, DY: &dy}) }

func (i *Injector) Key(code string, down bool) error {
	return i.log(Event{Type: "key", Code: code, Down: &down})
}

func (i *Injector) Text(text string) error { return i.log(Event{Type: "text", Text: text}) }

func (i *Injector) Close() error { return errors.Join(i.log(Event{Type: "close"}), i.file.Close()) }

func (i *Injector) log(event Event) error {
	event.Time = time.Now().UnixMilli()
	line, err := json.Marshal(event)
	if err != nil {
		return fmt.Errorf("encode an input event: %w", err)
	}
	i.lock.Lock()
	defer i.lock.Unlock()
	if _, err := i.file.Write(append(line, '\n')); err != nil {
		return fmt.Errorf("write the input log: %w", err)
	}
	return nil
}
