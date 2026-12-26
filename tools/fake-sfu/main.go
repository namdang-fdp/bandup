// Command fake-sfu speaks the HTTP API of the Cloudflare Realtime SFU and forwards real media, so
// calls can be tried with real browsers and without an account. For development and tests only: it
// knows one key, keeps everything in memory and listens on this machine.
//
//	go run . -listen 127.0.0.1:8787 -token fake
//
// Then start the backend with bandup.video.cloudflare.base-url=http://127.0.0.1:8787/v1 and any app
// id. GET /debug shows what every line sends and gets.
package main

import (
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"errors"
	"flag"
	"log"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/pion/webrtc/v4"
)

type description struct {
	Type string `json:"type"`
	SDP  string `json:"sdp"`
}

type trackObject struct {
	Location         string     `json:"location,omitempty"`
	Mid              string     `json:"mid,omitempty"`
	SessionID        string     `json:"sessionId,omitempty"`
	TrackName        string     `json:"trackName,omitempty"`
	Simulcast        *simulcast `json:"simulcast,omitempty"`
	ErrorCode        string     `json:"errorCode,omitempty"`
	ErrorDescription string     `json:"errorDescription,omitempty"`
}

type simulcast struct {
	PreferredRid     string `json:"preferredRid"`
	PriorityOrdering string `json:"priorityOrdering,omitempty"`
	RidNotAvailable  string `json:"ridNotAvailable,omitempty"`
}

type body struct {
	SessionDescription *description  `json:"sessionDescription,omitempty"`
	Tracks             []trackObject `json:"tracks,omitempty"`
	Force              bool          `json:"force,omitempty"`
}

type answer struct {
	SessionID                      string        `json:"sessionId,omitempty"`
	SessionDescription             *description  `json:"sessionDescription,omitempty"`
	RequiresImmediateRenegotiation bool          `json:"requiresImmediateRenegotiation"`
	Tracks                         []trackObject `json:"tracks,omitempty"`
}

// problem is an error the API answers with.
type problem struct {
	status int
	code   string
}

func (p problem) Error() string { return p.code }

type server struct {
	api   *webrtc.API
	token string

	mu    sync.Mutex
	lines map[string]*line
}

func main() {
	listen := flag.String("listen", "127.0.0.1:8787", "where to listen")
	token := flag.String("token", "fake", "the app token to accept")
	flag.Parse()

	api, err := newAPI()
	if err != nil {
		log.Fatal(err)
	}
	s := &server{api: api, token: *token, lines: map[string]*line{}}
	mux := http.NewServeMux()
	mux.HandleFunc("POST /v1/apps/{app}/sessions/new", s.guarded(s.open))
	mux.HandleFunc("POST /v1/apps/{app}/sessions/{line}/tracks/new", s.guarded(s.withLine((*line).add)))
	mux.HandleFunc("PUT /v1/apps/{app}/sessions/{line}/renegotiate", s.guarded(s.withLine((*line).renegotiate)))
	mux.HandleFunc("PUT /v1/apps/{app}/sessions/{line}/tracks/update", s.guarded(s.withLine((*line).update)))
	mux.HandleFunc("PUT /v1/apps/{app}/sessions/{line}/tracks/close", s.guarded(s.withLine((*line).remove)))
	mux.HandleFunc("GET /debug", s.debug)
	log.Printf("fake SFU on http://%s/v1", *listen)
	log.Fatal((&http.Server{Addr: *listen, Handler: mux, ReadHeaderTimeout: 5 * time.Second}).ListenAndServe())
}

type handler func(r *http.Request, in body) (*answer, error)

func (s *server) guarded(next handler) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		given := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
		if subtle.ConstantTimeCompare([]byte(given), []byte(s.token)) != 1 {
			reply(w, nil, problem{http.StatusUnauthorized, "unauthorized"})
			return
		}
		var in body
		if r.ContentLength != 0 {
			if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20)).Decode(&in); err != nil {
				reply(w, nil, problem{http.StatusBadRequest, "invalid_json"})
				return
			}
		}
		out, err := next(r, in)
		if err != nil {
			log.Printf("%s %s: %v", r.Method, r.URL.Path, err)
		}
		reply(w, out, err)
	}
}

func reply(w http.ResponseWriter, out *answer, err error) {
	w.Header().Set("Content-Type", "application/json")
	if err == nil {
		_ = json.NewEncoder(w).Encode(out)
		return
	}
	known := problem{http.StatusInternalServerError, "internal_error"}
	errors.As(err, &known)
	w.WriteHeader(known.status)
	_ = json.NewEncoder(w).Encode(map[string]string{"errorCode": known.code, "errorDescription": err.Error()})
}

func (s *server) open(*http.Request, body) (*answer, error) {
	pc, err := s.api.NewPeerConnection(webrtc.Configuration{})
	if err != nil {
		return nil, err
	}
	raw := make([]byte, 16)
	_, _ = rand.Read(raw)
	l := newLine(s, hex.EncodeToString(raw), pc)
	s.mu.Lock()
	s.lines[l.id] = l
	s.mu.Unlock()
	return &answer{SessionID: l.id}, nil
}

func (s *server) withLine(next func(*line, body) (*answer, error)) handler {
	return func(r *http.Request, in body) (*answer, error) {
		l := s.line(r.PathValue("line"))
		if l == nil {
			return nil, problem{http.StatusGone, "session_error"}
		}
		// The real one wants one change at a time as well.
		l.negotiating.Lock()
		defer l.negotiating.Unlock()
		return next(l, in)
	}
}

func (s *server) line(id string) *line {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.lines[id]
}

func (s *server) forget(id string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	delete(s.lines, id)
}

func (s *server) debug(w http.ResponseWriter, _ *http.Request) {
	s.mu.Lock()
	lines := make([]*line, 0, len(s.lines))
	for _, l := range s.lines {
		lines = append(lines, l)
	}
	s.mu.Unlock()
	out := map[string]any{}
	for _, l := range lines {
		out[l.id] = l.describe()
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(out)
}
