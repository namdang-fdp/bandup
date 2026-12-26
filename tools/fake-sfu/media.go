package main

import (
	"sync"
	"time"

	"github.com/pion/rtcp"
	"github.com/pion/rtp"
	"github.com/pion/webrtc/v4"
)

// source is one track a browser sends, in one or more qualities.
type source struct {
	pc   *webrtc.PeerConnection
	name string

	mu     sync.Mutex
	layers map[string]*layer // by rid, "" without simulcast
	sinks  map[*sink]bool
	codec  webrtc.RTPCodecCapability
	closed bool
}

type layer struct {
	ssrc webrtc.SSRC
	last time.Time
}

func newSource(pc *webrtc.PeerConnection, name string) *source {
	return &source{pc: pc, name: name, layers: map[string]*layer{}, sinks: map[*sink]bool{}}
}

func (s *source) flows() bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	return !s.closed && len(s.layers) > 0
}

func (s *source) join(to *sink) {
	s.mu.Lock()
	s.sinks[to] = true
	s.mu.Unlock()
	to.refresh()
}

func (s *source) close() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.closed = true
	s.sinks = map[*sink]bool{}
}

// read passes one quality on until the browser stops sending it.
func (s *source) read(track *webrtc.TrackRemote) {
	rid := track.RID()
	s.mu.Lock()
	s.layers[rid] = &layer{ssrc: track.SSRC(), last: time.Now()}
	s.codec = track.Codec().RTPCodecCapability
	s.mu.Unlock()
	for {
		packet, _, err := track.ReadRTP()
		if err != nil {
			return
		}
		s.mu.Lock()
		if s.closed {
			s.mu.Unlock()
			return
		}
		s.layers[rid].last = time.Now()
		sinks := make([]*sink, 0, len(s.sinks))
		for to := range s.sinks {
			sinks = append(sinks, to)
		}
		s.mu.Unlock()
		for _, to := range sinks {
			to.write(rid, packet)
		}
	}
}

// pick returns the quality to pass on: the wanted one, or whatever still arrives.
func (s *source) pick(wanted string) string {
	s.mu.Lock()
	defer s.mu.Unlock()
	if one := s.layers[wanted]; one != nil && time.Since(one.last) < 2*time.Second {
		return wanted
	}
	for rid, one := range s.layers {
		if time.Since(one.last) < 2*time.Second {
			return rid
		}
	}
	return wanted
}

func (s *source) askForPicture(rid string) {
	s.mu.Lock()
	one, video := s.layers[rid], s.codec.MimeType == webrtc.MimeTypeVP8
	s.mu.Unlock()
	if one != nil && video {
		_ = s.pc.WriteRTCP(pictureLost(one.ssrc))
	}
}

func (s *source) describe() map[string]any {
	s.mu.Lock()
	defer s.mu.Unlock()
	rids := []string{}
	for rid, one := range s.layers {
		if time.Since(one.last) < 2*time.Second {
			rids = append(rids, rid)
		}
	}
	return map[string]any{"name": s.name, "layers": rids, "codec": s.codec.MimeType}
}

// sink is one track a browser gets. Changing the quality must look like one stream to it.
type sink struct {
	from        *source
	track       *webrtc.TrackLocalStaticRTP
	transceiver *webrtc.RTPTransceiver

	mu       sync.Mutex
	wanted   string
	current  string
	started  bool
	closed   bool
	seqGap   uint16
	tsGap    uint32
	lastSeq  uint16
	lastTS   uint32
	lastTime time.Time
	bytes    uint64
	asked    time.Time
}

func newSink(from *source, wanted *simulcast) (*sink, error) {
	from.mu.Lock()
	codec := from.codec
	from.mu.Unlock()
	track, err := webrtc.NewTrackLocalStaticRTP(codec, from.name, from.name)
	if err != nil {
		return nil, err
	}
	to := &sink{from: from, track: track}
	if wanted != nil {
		to.wanted = wanted.PreferredRid
	}
	return to, nil
}

func (t *sink) prefer(rid string) {
	t.mu.Lock()
	t.wanted = rid
	t.mu.Unlock()
	t.refresh()
}

func (t *sink) close() {
	t.mu.Lock()
	t.closed = true
	t.mu.Unlock()
	t.from.mu.Lock()
	delete(t.from.sinks, t)
	t.from.mu.Unlock()
}

// refresh asks for a whole picture of the wanted quality, which is where a change can happen.
func (t *sink) refresh() {
	t.mu.Lock()
	if time.Since(t.asked) < 300*time.Millisecond {
		t.mu.Unlock()
		return
	}
	t.asked = time.Now()
	wanted := t.wanted
	t.mu.Unlock()
	t.from.askForPicture(t.from.pick(wanted))
}

func (t *sink) write(rid string, packet *rtp.Packet) {
	t.mu.Lock()
	wanted := t.wanted
	switching := !t.started || t.current != wanted
	t.mu.Unlock()
	target := wanted
	if switching || rid != wanted {
		target = t.from.pick(wanted)
	}

	t.mu.Lock()
	defer t.mu.Unlock()
	if t.closed {
		return
	}
	video := t.from.codec.MimeType == webrtc.MimeTypeVP8
	if !t.started || t.current != target {
		if rid != target || video && !wholePicture(packet.Payload) {
			if rid == target && time.Since(t.asked) > time.Second {
				t.asked = time.Now()
				go t.from.askForPicture(target)
			}
			if !t.started || rid != t.current {
				return
			}
		} else {
			t.adopt(rid, packet)
		}
	}
	if rid != t.current {
		return
	}
	out := *packet
	out.Header = packet.Header.Clone()
	out.Extensions = nil
	out.Extension = false
	out.SequenceNumber += t.seqGap
	out.Timestamp += t.tsGap
	if int16(out.SequenceNumber-t.lastSeq) > 0 {
		t.lastSeq, t.lastTS, t.lastTime = out.SequenceNumber, out.Timestamp, time.Now()
	}
	t.bytes += uint64(out.MarshalSize())
	_ = t.track.WriteRTP(&out)
}

// adopt continues the numbers of the last quality with this one.
func (t *sink) adopt(rid string, packet *rtp.Packet) {
	if t.started {
		passed := uint32(time.Since(t.lastTime).Milliseconds()) * t.from.codec.ClockRate / 1000
		t.seqGap = t.lastSeq + 1 - packet.SequenceNumber
		t.tsGap = t.lastTS + max(passed, 1) - packet.Timestamp
	} else {
		t.lastSeq = packet.SequenceNumber - 1
	}
	t.current, t.started = rid, true
}

// listen passes the browser's wish for a whole picture on.
func (t *sink) listen() {
	for {
		packets, _, err := t.transceiver.Sender().ReadRTCP()
		if err != nil {
			return
		}
		for _, packet := range packets {
			switch packet.(type) {
			case *rtcp.PictureLossIndication, *rtcp.FullIntraRequest:
				t.refresh()
			}
		}
	}
}

func (t *sink) describe() map[string]any {
	t.mu.Lock()
	defer t.mu.Unlock()
	return map[string]any{"name": t.from.name, "wanted": t.wanted, "layer": t.current, "bytes": t.bytes}
}

// wholePicture reads a VP8 payload (RFC 7741): the first packet of a key frame.
func wholePicture(payload []byte) bool {
	if len(payload) < 1 || payload[0]&0x10 == 0 || payload[0]&0x07 != 0 {
		return false
	}
	at := 1
	if payload[0]&0x80 != 0 {
		if len(payload) < 2 {
			return false
		}
		flags := payload[1]
		at = 2
		if flags&0x80 != 0 { // picture id
			if len(payload) <= at {
				return false
			}
			if payload[at]&0x80 != 0 {
				at++
			}
			at++
		}
		if flags&0x40 != 0 { // TL0PICIDX
			at++
		}
		if flags&0x30 != 0 { // TID or KEYIDX
			at++
		}
	}
	return len(payload) > at && payload[at]&0x01 == 0
}
