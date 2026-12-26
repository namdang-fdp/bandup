package main

import (
	"log"
	"net/http"
	"sync"
	"time"

	"github.com/pion/interceptor"
	"github.com/pion/rtcp"
	"github.com/pion/webrtc/v4"
)

// line is one browser's connection, a "session" in the API.
type line struct {
	server      *server
	id          string
	pc          *webrtc.PeerConnection
	negotiating sync.Mutex

	mu   sync.Mutex
	sent map[string]*source // by mid
	got  map[string]*sink   // by mid
}

// Only what every browser has. Pictures are VP8 so a headless one can take part.
func newAPI() (*webrtc.API, error) {
	media := &webrtc.MediaEngine{}
	if err := media.RegisterCodec(webrtc.RTPCodecParameters{
		RTPCodecCapability: webrtc.RTPCodecCapability{
			MimeType: webrtc.MimeTypeOpus, ClockRate: 48000, Channels: 2,
			SDPFmtpLine: "minptime=10;useinbandfec=1;usedtx=1;maxaveragebitrate=32000",
		},
		PayloadType: 111,
	}, webrtc.RTPCodecTypeAudio); err != nil {
		return nil, err
	}
	feedback := []webrtc.RTCPFeedback{
		{Type: "goog-remb"}, {Type: "ccm", Parameter: "fir"}, {Type: "nack"}, {Type: "nack", Parameter: "pli"},
	}
	if err := media.RegisterCodec(webrtc.RTPCodecParameters{
		RTPCodecCapability: webrtc.RTPCodecCapability{
			MimeType: webrtc.MimeTypeVP8, ClockRate: 90000, RTCPFeedback: feedback,
		},
		PayloadType: 96,
	}, webrtc.RTPCodecTypeVideo); err != nil {
		return nil, err
	}
	if err := webrtc.ConfigureSimulcastExtensionHeaders(media); err != nil {
		return nil, err
	}
	registry := &interceptor.Registry{}
	if err := webrtc.RegisterDefaultInterceptors(media, registry); err != nil {
		return nil, err
	}
	settings := webrtc.SettingEngine{}
	settings.SetIncludeLoopbackCandidate(true)
	return webrtc.NewAPI(
		webrtc.WithMediaEngine(media),
		webrtc.WithInterceptorRegistry(registry),
		webrtc.WithSettingEngine(settings)), nil
}

func newLine(s *server, id string, pc *webrtc.PeerConnection) *line {
	l := &line{server: s, id: id, pc: pc, sent: map[string]*source{}, got: map[string]*sink{}}
	pc.OnTrack(func(track *webrtc.TrackRemote, receiver *webrtc.RTPReceiver) {
		for _, transceiver := range pc.GetTransceivers() {
			if transceiver.Receiver() != receiver {
				continue
			}
			l.mu.Lock()
			from := l.sent[transceiver.Mid()]
			l.mu.Unlock()
			if from != nil {
				from.read(track)
			}
		}
	})
	pc.OnConnectionStateChange(func(state webrtc.PeerConnectionState) {
		log.Printf("%.8s is %s", id, state)
		if state == webrtc.PeerConnectionStateFailed || state == webrtc.PeerConnectionStateClosed {
			l.end()
		}
	})
	return l
}

func (l *line) end() {
	l.server.forget(l.id)
	l.mu.Lock()
	sent, got := l.sent, l.got
	l.sent, l.got = map[string]*source{}, map[string]*sink{}
	l.mu.Unlock()
	for _, from := range sent {
		from.close()
	}
	for _, to := range got {
		to.close()
	}
	_ = l.pc.Close()
}

func (l *line) add(in body) (*answer, error) {
	if in.SessionDescription != nil {
		return l.publish(in)
	}
	return l.subscribe(in)
}

func (l *line) publish(in body) (*answer, error) {
	l.mu.Lock()
	for _, track := range in.Tracks {
		l.sent[track.Mid] = newSource(l.pc, track.TrackName)
	}
	l.mu.Unlock()
	local, err := l.respond(in.SessionDescription)
	if err != nil {
		return nil, err
	}
	return &answer{SessionDescription: local, Tracks: in.Tracks}, nil
}

// respond answers an offer of the browser.
func (l *line) respond(offer *description) (*description, error) {
	if err := l.pc.SetRemoteDescription(webrtc.SessionDescription{Type: webrtc.SDPTypeOffer, SDP: offer.SDP}); err != nil {
		return nil, problem{http.StatusBadRequest, "invalid_sdp"}
	}
	reply, err := l.pc.CreateAnswer(nil)
	if err != nil {
		return nil, err
	}
	return l.settle(reply)
}

// settle waits for all addresses, because nothing can follow later.
func (l *line) settle(local webrtc.SessionDescription) (*description, error) {
	gathered := webrtc.GatheringCompletePromise(l.pc)
	if err := l.pc.SetLocalDescription(local); err != nil {
		return nil, err
	}
	<-gathered
	return &description{Type: local.Type.String(), SDP: l.pc.LocalDescription().SDP}, nil
}

func (l *line) subscribe(in body) (*answer, error) {
	type opened struct {
		transceiver *webrtc.RTPTransceiver
		to          *sink
	}
	added := map[int]opened{}
	out := make([]trackObject, len(in.Tracks))
	for i, wanted := range in.Tracks {
		out[i] = trackObject{SessionID: wanted.SessionID, TrackName: wanted.TrackName}
		from := l.server.find(wanted)
		if from == nil {
			out[i].ErrorCode = "not_found_track_error"
			continue
		}
		to, err := newSink(from, wanted.Simulcast)
		if err != nil {
			return nil, err
		}
		transceiver, err := l.pc.AddTransceiverFromTrack(to.track, webrtc.RTPTransceiverInit{
			Direction: webrtc.RTPTransceiverDirectionSendonly,
		})
		if err != nil {
			return nil, err
		}
		added[i] = opened{transceiver, to}
	}
	if len(added) == 0 {
		return &answer{Tracks: out}, nil
	}
	offer, err := l.pc.CreateOffer(nil)
	if err != nil {
		return nil, err
	}
	local, err := l.settle(offer)
	if err != nil {
		return nil, err
	}
	for i, one := range added {
		out[i].Mid = one.transceiver.Mid()
		one.to.transceiver = one.transceiver
		l.mu.Lock()
		l.got[out[i].Mid] = one.to
		l.mu.Unlock()
		one.to.from.join(one.to)
		go one.to.listen()
	}
	return &answer{SessionDescription: local, RequiresImmediateRenegotiation: true, Tracks: out}, nil
}

// find waits a little: the real one also needs the media to flow first.
func (s *server) find(wanted trackObject) *source {
	other := s.line(wanted.SessionID)
	if other == nil {
		return nil
	}
	for range 40 {
		other.mu.Lock()
		for _, from := range other.sent {
			if from.name == wanted.TrackName && from.flows() {
				other.mu.Unlock()
				return from
			}
		}
		other.mu.Unlock()
		time.Sleep(50 * time.Millisecond)
	}
	return nil
}

func (l *line) renegotiate(in body) (*answer, error) {
	if in.SessionDescription == nil || in.SessionDescription.Type != "answer" {
		return nil, problem{http.StatusBadRequest, "invalid_sdp"}
	}
	if err := l.pc.SetRemoteDescription(webrtc.SessionDescription{
		Type: webrtc.SDPTypeAnswer, SDP: in.SessionDescription.SDP,
	}); err != nil {
		return nil, problem{http.StatusBadRequest, "invalid_sdp"}
	}
	return &answer{}, nil
}

func (l *line) update(in body) (*answer, error) {
	for _, track := range in.Tracks {
		l.mu.Lock()
		to := l.got[track.Mid]
		l.mu.Unlock()
		if to == nil {
			return &answer{Tracks: []trackObject{{Mid: track.Mid, ErrorCode: "not_found_track_error"}}}, nil
		}
		if track.Simulcast != nil {
			to.prefer(track.Simulcast.PreferredRid)
		}
	}
	return &answer{Tracks: in.Tracks}, nil
}

func (l *line) remove(in body) (*answer, error) {
	for _, track := range in.Tracks {
		l.mu.Lock()
		from, to := l.sent[track.Mid], l.got[track.Mid]
		delete(l.sent, track.Mid)
		delete(l.got, track.Mid)
		l.mu.Unlock()
		if from != nil {
			from.close()
		}
		if to != nil {
			to.close()
			if !in.Force {
				_ = to.transceiver.Stop()
			}
		}
	}
	if in.Force || in.SessionDescription == nil {
		return &answer{Tracks: in.Tracks}, nil
	}
	local, err := l.respond(in.SessionDescription)
	if err != nil {
		return nil, err
	}
	return &answer{SessionDescription: local, Tracks: in.Tracks}, nil
}

func (l *line) describe() map[string]any {
	l.mu.Lock()
	defer l.mu.Unlock()
	sends := map[string]any{}
	for mid, from := range l.sent {
		sends[mid] = from.describe()
	}
	gets := map[string]any{}
	for mid, to := range l.got {
		gets[mid] = to.describe()
	}
	return map[string]any{"state": l.pc.ConnectionState().String(), "sends": sends, "gets": gets}
}

func pictureLost(ssrc webrtc.SSRC) []rtcp.Packet {
	return []rtcp.Packet{&rtcp.PictureLossIndication{MediaSSRC: uint32(ssrc)}}
}
