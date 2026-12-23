package session

import (
	"io"
	"sync/atomic"

	"github.com/pion/interceptor"
	"github.com/pion/rtp"
)

type directPacer struct {
	writer atomic.Pointer[interceptor.RTPWriter]
}

func (p *directPacer) AddStream(_ uint32, writer interceptor.RTPWriter) { p.writer.Store(&writer) }

func (p *directPacer) SetTargetBitrate(int) {}

func (p *directPacer) Write(header *rtp.Header, payload []byte, attributes interceptor.Attributes) (int, error) {
	writer := p.writer.Load()
	if writer == nil {
		return 0, io.ErrClosedPipe
	}
	return (*writer).Write(header, payload, attributes)
}

func (p *directPacer) Close() error {
	p.writer.Store(nil)
	return nil
}
