package systemjobs

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestAutoCompleteRejectsUnauthorizedCallers(t *testing.T) {
	// Reject when cron secret is unconfigured.
	hEmpty := New(nil, "")
	req := httptest.NewRequest(http.MethodPost, "/api/v1/system/orders/auto-complete", nil)
	rec := httptest.NewRecorder()
	hEmpty.AutoComplete(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 when secret empty, got %d", rec.Code)
	}

	// Reject when header is missing or mismatched.
	h := New(nil, "super-secret-cron-token")
	req2 := httptest.NewRequest(http.MethodPost, "/api/v1/system/orders/auto-complete", nil)
	req2.Header.Set("X-Savi-Cron-Secret", "wrong-secret")
	rec2 := httptest.NewRecorder()
	h.AutoComplete(rec2, req2)
	if rec2.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for wrong secret, got %d", rec2.Code)
	}
}
