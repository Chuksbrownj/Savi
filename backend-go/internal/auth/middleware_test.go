package auth

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestRequireRolesMiddleware(t *testing.T) {
	mw := RequireRoles(RoleBusinessOwner, RoleAdmin)
	h := mw(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	}))

	// Missing claims returns 401.
	req := httptest.NewRequest(http.MethodGet, "/api/v1/business/secure", nil)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 without claims, got %d", rec.Code)
	}

	// Disallowed role returns 403.
	reqCust := httptest.NewRequest(http.MethodGet, "/api/v1/business/secure", nil)
	reqCust = reqCust.WithContext(context.WithValue(reqCust.Context(), claimsKey, &Claims{UserType: RoleCustomer}))
	recCust := httptest.NewRecorder()
	h.ServeHTTP(recCust, reqCust)
	if recCust.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for customer role, got %d", recCust.Code)
	}

	// Allowed role returns 200.
	reqOwner := httptest.NewRequest(http.MethodGet, "/api/v1/business/secure", nil)
	reqOwner = reqOwner.WithContext(context.WithValue(reqOwner.Context(), claimsKey, &Claims{UserType: RoleBusinessOwner}))
	recOwner := httptest.NewRecorder()
	h.ServeHTTP(recOwner, reqOwner)
	if recOwner.Code != http.StatusOK {
		t.Fatalf("expected 200 for business owner, got %d", recOwner.Code)
	}
}

func TestAuthenticateRejectsMissingOrInvalidToken(t *testing.T) {
	tm := NewTokenManager("0123456789abcdef0123456789abcdef", 15*time.Minute, 30*24*time.Hour)
	ah := NewHandler(nil, tm)
	h := ah.Authenticate(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	}))

	for _, hdr := range []string{"", "Basic abc", "Bearer invalid.jwt.token"} {
		req := httptest.NewRequest(http.MethodGet, "/api/v1/auth/me", nil)
		if hdr != "" {
			req.Header.Set("Authorization", hdr)
		}
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		if rec.Code != http.StatusUnauthorized {
			t.Fatalf("header %q: expected 401, got %d", hdr, rec.Code)
		}
	}
}
