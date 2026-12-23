package session

import (
	"context"
	"crypto/rand"
	"encoding/binary"
	"sync"
	"sync/atomic"
	"time"

	"github.com/pion/rtp/codecs"

	"github.com/coinbaselarper/opendesk/host/internal/media"
)

const (
	videoClockRate      = 90_000
	ticksPerMillisecond = videoClockRate / 1000
	maxPayloadBytes     = 1_160
	maxQueuedFrames     = 2
	burstPackets        = 32
	pacingHeadroom      = 3
	maxFrameSpread      = 12 * time.Millisecond
	bitsPerKilobit      = 1000
	bitsPerByte         = 8
)

type packetWriter interface {
	write(payload []byte, timestamp uint32, last bool) error
}

type packedFrame struct {
	payloads  [][]byte
	timestamp uint32
	bytes     int

	encodeTime time.Duration
}

type pipelineCounters struct {
	frames     atomic.Int64
	bytes      atomic.Int64
	encodeTime atomic.Int64
}

type pipeline struct {
	writer    packetWriter
	keyframes *keyframeRequests
	kbps      func() int
	onSize    func(size media.Size, first bool)
	counters  pipelineCounters

	lock          sync.Mutex
	wake          chan struct{}
	queue         []packedFrame
	needsKeyframe bool
	payloader     codecs.H264Payloader
	size          media.Size
	firstCapture  time.Time
	baseTimestamp uint32
	lastTimestamp uint32
}

func newPipeline(
	writer packetWriter, keyframes *keyframeRequests, kbps func() int, onSize func(size media.Size, first bool),
) *pipeline {
	return &pipeline{
		writer: writer, keyframes: keyframes, kbps: kbps, onSize: onSize,
		wake: make(chan struct{}, 1), needsKeyframe: true, baseTimestamp: randomTimestamp(),
	}
}

func randomTimestamp() uint32 {
	var random [4]byte
	rand.Read(random[:])
	return binary.LittleEndian.Uint32(random[:])
}

func (p *pipeline) deliver(frame media.Frame) {
	p.lock.Lock()
	previous := p.size
	p.size = frame.Size
	p.enqueue(frame)
	p.lock.Unlock()
	if frame.Size != previous {
		p.onSize(frame.Size, previous == media.Size{})
	}
}

func (p *pipeline) enqueue(frame media.Frame) {
	if frame.Keyframe {
		p.queue = nil
		p.needsKeyframe = false
		p.keyframes.satisfied()
	}
	if len(p.queue) >= maxQueuedFrames {
		p.queue = nil
		p.needsKeyframe = true
	}
	if p.needsKeyframe {
		p.keyframes.ask()
		return
	}
	packed := packedFrame{
		payloads: p.payloader.Payload(maxPayloadBytes, frame.Data), encodeTime: frame.EncodeTime,
	}
	if len(packed.payloads) == 0 {
		return
	}
	packed.timestamp = p.timestamp(frame.CapturedAt)
	for _, payload := range packed.payloads {
		packed.bytes += len(payload)
	}
	p.queue = append(p.queue, packed)
	select {
	case p.wake <- struct{}{}:
	default:
	}
}

func (p *pipeline) timestamp(capturedAt time.Time) uint32 {
	if p.firstCapture.IsZero() {
		p.firstCapture = capturedAt
		p.lastTimestamp = p.baseTimestamp - 1
	}
	elapsed := capturedAt.Sub(p.firstCapture).Microseconds()
	timestamp := p.baseTimestamp + uint32(elapsed*ticksPerMillisecond/1000)
	if int32(timestamp-p.lastTimestamp) <= 0 {
		timestamp = p.lastTimestamp + 1
	}
	p.lastTimestamp = timestamp
	return timestamp
}

func (p *pipeline) run(ctx context.Context) {
	for {
		select {
		case <-ctx.Done():
			return
		case <-p.wake:
		}
		for frame, ok := p.next(); ok; frame, ok = p.next() {
			if err := p.send(ctx, frame); err != nil {
				p.abandon()
				continue
			}
			p.counters.frames.Add(1)
			p.counters.bytes.Add(int64(frame.bytes))
			p.counters.encodeTime.Add(int64(frame.encodeTime))
		}
	}
}

func (p *pipeline) next() (packedFrame, bool) {
	p.lock.Lock()
	defer p.lock.Unlock()
	if len(p.queue) == 0 {
		return packedFrame{}, false
	}
	frame := p.queue[0]
	p.queue = p.queue[1:]
	return frame, true
}

func (p *pipeline) abandon() {
	p.lock.Lock()
	defer p.lock.Unlock()
	p.queue = nil
	p.needsKeyframe = true
	p.keyframes.ask()
}

func (p *pipeline) send(ctx context.Context, frame packedFrame) error {
	pause := p.burstPause(frame)
	for index, payload := range frame.payloads {
		if index > 0 && index%burstPackets == 0 {
			select {
			case <-ctx.Done():
				return ctx.Err()
			case <-time.After(pause):
			}
		}
		if err := p.writer.write(payload, frame.timestamp, index == len(frame.payloads)-1); err != nil {
			return err
		}
	}
	return nil
}

func (p *pipeline) burstPause(frame packedFrame) time.Duration {
	pauses := (len(frame.payloads) - 1) / burstPackets
	if pauses == 0 {
		return 0
	}
	bitsPerSecond := p.kbps() * bitsPerKilobit * pacingHeadroom
	spread := time.Duration(frame.bytes*bitsPerByte) * time.Second / time.Duration(bitsPerSecond)
	return min(spread, maxFrameSpread) / time.Duration(pauses)
}
