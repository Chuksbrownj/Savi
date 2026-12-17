package httpx

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
	"time"
)

func TestRateLimiterBurstRefillAndIsolation(t *testing.T) {
	rl := NewRateLimiter(60, 2)
	now := time.Date(2026, 12, 17, 12, 0, 0, 0, time.UTC)
	rl.now = func() time.Time { return now }

	ok, rem, wait := rl.Allow("1.2.3.4")
	if !ok || rem != 1 || wait != 0 {
		t.Fatalf("expected first request allowed with rem=1, got ok=%v rem=%d wait=%v", ok, rem, wait)
	}
	ok, rem, _ = rl.Allow("1.2.3.4")
	if !ok || rem != 0 {
		t.Fatalf("expected second request allowed with rem=0, got ok=%v rem=%d", ok, rem)
	}
	ok, rem, wait = rl.Allow("1.2.3.4")
	if ok || rem != 0 || wait < time.Second {
		t.Fatalf("expected third request blocked, got ok=%v rem=%d wait=%v", ok, rem, wait)
	}

	// Separate IP must not be affected by exhausted client.
	ok, _, _ = rl.Allow("5.6.7.8")
	if !ok {
		t.Fatal("expected independent IP to be allowed")
	}

	// Refill 1 token after 1 second at 60 req/min.
	now = now.Add(time.Second)
	ok, _, _ = rl.Allow("1.2.3.4")
	if !ok {
		t.Fatal("expected token refill after 1 second")
	}

	// Evict stale entries past TTL.
	now = now.Add(rl.ttl + time.Minute)
	rl.Allow("9.9.9.9")
	if _, exists := rl.buckets["5.6.7.8"]; exists {
		t.Fatal("expected stale bucket to be evicted")
	}
}

func TestRateLimiterMiddlewareHeadersAnd429(t *testing.T) {
	rl := NewRateLimiter(60, 1)
	h := rl.Middleware(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	}))

	// Preflight OPTIONS must bypass throttling.
	optReq := httptest.NewRequest(http.MethodOptions, "/api/v1/auth/login", nil)
	optReq.RemoteAddr = "10.0.0.1:1234"
	optRec := httptest.NewRecorder()
	h.ServeHTTP(optRec, optReq)
	if optRec.Code != http.StatusOK {
		t.Fatalf("expected OPTIONS status 200, got %d", optRec.Code)
	}

	req1 := httptest.NewRequest(http.MethodPost, "/api/v1/auth/login", nil)
	req1.Header.Set("CF-Connecting-IP", "203.0.113.10")
	rec1 := httptest.NewRecorder()
	h.ServeHTTP(rec1, req1)
	if rec1.Code != http.StatusOK || rec1.Header().Get("X-RateLimit-Limit") != "1" {
		t.Fatalf("expected 200 with limit header, got %d (%s)", rec1.Code, rec1.Header().Get("X-RateLimit-Limit"))
	}

	req2 := httptest.NewRequest(http.MethodPost, "/api/v1/auth/login", nil)
	req2.Header.Set("CF-Connecting-IP", "203.0.113.10")
	rec2 := httptest.NewRecorder()
	h.ServeHTTP(rec2, req2)
	if rec2.Code != http.StatusTooManyRequests {
		t.Fatalf("expected 429, got %d", rec2.Code)
	}
	if rec2.Header().Get("Retry-After") == "" {
		t.Fatal("expected Retry-After header on 429")
	}
	var body map[string]string
	if err := json.Unmarshal(rec2.Body.Bytes(), &body); err != nil || body["error"] == "" {
		t.Fatalf("expected JSON error body on 429, got %s", rec2.Body.String())
	}
}

func TestRateLimiterConcurrency(t *testing.T) {
	rl := NewRateLimiter(60, 10)
	var wg sync.WaitGroup
	var mu sync.Mutex
	allowed := 0
	for i := 0; i < 30; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if ok, _, _ := rl.Allow("198.51.100.7"); ok {
				mu.Lock()
				allowed++
				mu.Unlock()
			}
		}()
	}
	wg.Wait()
	if allowed != 10 {
		t.Fatalf("expected exactly 10 allowed requests, got %d", allowed)
	}
}

func TestClientIPResolution(t *testing.T) {
	r := httptest.NewRequest(http.MethodGet, "/", nil)
	r.RemoteAddr = "127.0.0.1:54321"
	if got := ClientIP(r); got != "127.0.0.1" {
		t.Fatalf("expected 127.0.0.1, got %s", got)
	}
	r.Header.Set("X-Forwarded-For", "198.51.100.2, 10.0.0.1")
	if got := ClientIP(r); got != "198.51.100.2" {
		t.Fatalf("expected XFF IP, got %s", got)
	}
	r.Header.Set("CF-Connecting-IP", "203.0.113.99")
	if got := ClientIP(r); got != "203.0.113.99" {
		t.Fatalf("expected Cloudflare IP, got %s", got)
	}
}

func TestCORSMiddleware(t *testing.T) {
	mw := CORS([]string{"https://app.savi.ng"})
	h := mw(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		JSON(w, http.StatusOK, map[string]bool{"ok": true})
	}))

	// Disallowed origin gets 403.
	bad := httptest.NewRequest(http.MethodGet, "/api/v1/services", nil)
	bad.Header.Set("Origin", "https://evil.example")
	badRec := httptest.NewRecorder()
	h.ServeHTTP(badRec, bad)
	if badRec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for disallowed origin, got %d", badRec.Code)
	}

	// Allowed origin preflight returns 204 with CORS headers.
	pre := httptest.NewRequest(http.MethodOptions, "/api/v1/services", nil)
	pre.Header.Set("Origin", "https://app.savi.ng")
	preRec := httptest.NewRecorder()
	h.ServeHTTP(preRec, pre)
	if preRec.Code != http.StatusNoContent || preRec.Header().Get("Access-Control-Allow-Origin") != "https://app.savi.ng" {
		t.Fatalf("unexpected preflight response: %d %q", preRec.Code, preRec.Header().Get("Access-Control-Allow-Origin"))
	}

	// Non-browser request without Origin passes through.
	direct := httptest.NewRequest(http.MethodGet, "/api/v1/services", nil)
	directRec := httptest.NewRecorder()
	h.ServeHTTP(directRec, direct)
	if directRec.Code != http.StatusOK {
		t.Fatalf("expected 200 without origin, got %d", directRec.Code)
	}
}
