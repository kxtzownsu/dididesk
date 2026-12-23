package platform

type native struct{}

func New() Platform { return native{} }

func (native) Name() string { return "macos" }
