package ai

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestChatValidationAndMockGemini(t *testing.T) {
	// Unconfigured API key returns 503.
	hUnconfigured := New("")
	req := httptest.NewRequest(http.MethodPost, "/api/v1/ai/chat", strings.NewReader(`{"message":"oil stain"}`))
	rec := httptest.NewRecorder()
	hUnconfigured.Chat(rec, req)
	if rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("expected 503 without key, got %d", rec.Code)
	}

	// Mock Gemini server verifies request and returns reply.
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Query().Get("key") != "test-gemini-key" {
			w.WriteHeader(http.StatusForbidden)
			return
		}
		_, _ = w.Write([]byte(`{"candidates":[{"content":{"parts":[{"text":"Blot with cold water and mild dish soap."}]}}]}`))
	}))
	defer srv.Close()

	h := New("test-gemini-key")
	h.endpoint = srv.URL

	// Empty message returns 400.
	badReq := httptest.NewRequest(http.MethodPost, "/api/v1/ai/chat", strings.NewReader(`{"message":"   "}`))
	badRec := httptest.NewRecorder()
	h.Chat(badRec, badReq)
	if badRec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for blank message, got %d", badRec.Code)
	}

	// Valid message + history returns 200 with reply.
	okReq := httptest.NewRequest(http.MethodPost, "/api/v1/ai/chat", strings.NewReader(`{"message":"Palm oil on cotton","history":[{"role":"user","content":"Hi"}]}`))
	okRec := httptest.NewRecorder()
	h.Chat(okRec, okReq)
	if okRec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d: %s", okRec.Code, okRec.Body.String())
	}
	var out map[string]string
	if err := json.Unmarshal(okRec.Body.Bytes(), &out); err != nil || !strings.Contains(out["reply"], "cold water") {
		t.Fatalf("unexpected reply: %s", okRec.Body.String())
	}
}
