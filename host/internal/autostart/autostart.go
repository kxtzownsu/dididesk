package autostart

type Setting interface {
	Enabled() (bool, error)
	SetEnabled(enabled bool) error
}
