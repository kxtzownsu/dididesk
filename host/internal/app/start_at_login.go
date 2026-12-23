package app

import "errors"

func (h *Host) findStartAtLogin() {
	if !h.options.StartAtLogin {
		return
	}
	setting, err := h.system.Autostart()
	if errors.Is(err, errors.ErrUnsupported) {
		return
	}
	if err != nil {
		h.board.report(topicStartAtLogin, err)
		return
	}
	h.startAtLogin = setting
	h.showStartAtLogin(nil)
}

func (h *Host) enableStartAtLoginOnce() {
	if h.startAtLogin == nil {
		return
	}
	first, err := h.vault.AskOnceAboutStartAtLogin()
	if err != nil {
		h.board.report(topicStartAtLogin, err)
		return
	}
	if first {
		h.setStartAtLogin(true)
	}
}

func (h *Host) setStartAtLogin(enabled bool) {
	if h.startAtLogin != nil {
		h.showStartAtLogin(h.startAtLogin.SetEnabled(enabled))
	}
}

func (h *Host) showStartAtLogin(changeFailure error) {
	enabled, err := h.startAtLogin.Enabled()
	if changeFailure != nil {
		err = changeFailure
	}
	h.board.change(func(v *view) {
		v.canStartAtLogin, v.startAtLogin, v.problems[topicStartAtLogin] = true, enabled, err
	})
}
