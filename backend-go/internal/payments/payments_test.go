package payments

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

const testAESKeyHex = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"

func TestEncryptDecryptProviderConfig(t *testing.T) {
	in := map[string]string{"secretKey": "FLWSECK_TEST-123", "webhookSecret": "whsec_abc"}
	enc, err := EncryptProviderConfig(in, testAESKeyHex)
	if err != nil {
		t.Fatalf("encrypt failed: %v", err)
	}
	if strings.Contains(enc, "FLWSECK_TEST-123") {
		t.Fatal("encrypted output leaked plaintext secret")
	}
	out, err := decryptProviderConfig(enc, testAESKeyHex)
	if err != nil {
		t.Fatalf("decrypt failed: %v", err)
	}
	if out["secretKey"] != in["secretKey"] || out["webhookSecret"] != in["webhookSecret"] {
		t.Fatalf("round-trip mismatch: %+v", out)
	}

	// Wrong key length and tampered payloads must fail.
	if _, err := EncryptProviderConfig(in, "short"); err == nil {
		t.Fatal("expected error for invalid key")
	}
	if _, err := decryptProviderConfig(enc+"tamper", testAESKeyHex); err == nil {
		t.Fatal("expected error for tampered ciphertext")
	}
	if _, err := decryptProviderConfig("only.two", testAESKeyHex); err == nil {
		t.Fatal("expected error for malformed payload")
	}
}

func TestWebhookSignatureValidation(t *testing.T) {
	h := New(nil, testAESKeyHex, "https://app.savi.ng/payment/callback", "test-webhook-secret")
	payload := `{"event":"charge.completed","data":{"status":"successful","tx_ref":"SAVI-1"}}`

	// Reject missing signature.
	req := httptest.NewRequest(http.MethodPost, "/api/v1/webhooks/flutterwave", strings.NewReader(payload))
	rec := httptest.NewRecorder()
	h.Webhook(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 without signature, got %d", rec.Code)
	}

	// Accept valid hex HMAC signature (no data.id short-circuits cleanly before DB).
	mac := hmac.New(sha256.New, []byte("test-webhook-secret"))
	mac.Write([]byte(payload))
	hexSig := fmt.Sprintf("%x", mac.Sum(nil))
	req2 := httptest.NewRequest(http.MethodPost, "/api/v1/webhooks/flutterwave", strings.NewReader(payload))
	req2.Header.Set("flutterwave-signature", hexSig)
	rec2 := httptest.NewRecorder()
	h.Webhook(rec2, req2)
	if rec2.Code != http.StatusOK {
		t.Fatalf("expected 200 for valid hex signature, got %d: %s", rec2.Code, rec2.Body.String())
	}

	// Accept valid base64 HMAC signature.
	b64Sig := base64.StdEncoding.EncodeToString(mac.Sum(nil))
	req3 := httptest.NewRequest(http.MethodPost, "/api/v1/webhooks/flutterwave", strings.NewReader(payload))
	req3.Header.Set("flutterwave-signature", b64Sig)
	rec3 := httptest.NewRecorder()
	h.Webhook(rec3, req3)
	if rec3.Code != http.StatusOK {
		t.Fatalf("expected 200 for valid base64 signature, got %d", rec3.Code)
	}

	// Accept legacy verif-hash header and reject invalid JSON with 400.
	req4 := httptest.NewRequest(http.MethodPost, "/api/v1/webhooks/flutterwave", strings.NewReader("{bad json"))
	req4.Header.Set("verif-hash", "test-webhook-secret")
	rec4 := httptest.NewRecorder()
	h.Webhook(rec4, req4)
	if rec4.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for invalid JSON, got %d", rec4.Code)
	}

	// Empty server secret must always reject.
	noSecret := New(nil, testAESKeyHex, "https://app.savi.ng/payment/callback", "")
	req5 := httptest.NewRequest(http.MethodPost, "/api/v1/webhooks/flutterwave", strings.NewReader(payload))
	rec5 := httptest.NewRecorder()
	noSecret.Webhook(rec5, req5)
	if rec5.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 when webhook secret unconfigured, got %d", rec5.Code)
	}
}

func TestFlutterwaveClientInitializeAndVerify(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer flw-secret" {
			w.WriteHeader(http.StatusUnauthorized)
			_, _ = w.Write([]byte(`{"status":"error","message":"Unauthorized key"}`))
			return
		}
		switch {
		case r.Method == http.MethodPost && r.URL.Path == "/payments":
			_, _ = w.Write([]byte(`{"status":"success","message":"Hosted Link","data":{"link":"https://checkout.flutterwave.com/pay/xyz"}}`))
		case r.Method == http.MethodGet && r.URL.Path == "/transactions/987654/verify":
			_, _ = w.Write([]byte(`{"status":"success","data":{"id":987654,"tx_ref":"SAVI-ORD-1","amount":7500.5,"currency":"ngn","status":"SUCCESSFUL"}}`))
		case r.Method == http.MethodGet && r.URL.Path == "/transactions/err/verify":
			_, _ = w.Write([]byte(`{"status":"error","message":"Transaction not found"}`))
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer srv.Close()

	fw := NewFlutterwave("flw-secret")
	fw.baseURL = srv.URL

	link, err := fw.Initialize(context.Background(), "SAVI-ORD-1", "7500.50", "NGN", "https://app.savi.ng/payment/callback", "a@b.com", "Amara", "0801234", nil)
	if err != nil || link != "https://checkout.flutterwave.com/pay/xyz" {
		t.Fatalf("unexpected initialize result: link=%q err=%v", link, err)
	}

	v, err := fw.Verify(context.Background(), "987654")
	if err != nil {
		t.Fatalf("verify failed: %v", err)
	}
	if v.TransactionID != "987654" || v.Reference != "SAVI-ORD-1" || v.Amount != "7500.5" || v.Currency != "NGN" || v.Status != "successful" {
		t.Fatalf("unexpected verified payload: %+v", v)
	}

	// Ensure envelope status:"error" surfaces message cleanly.
	if _, err := fw.Verify(context.Background(), "err"); err == nil || !strings.Contains(err.Error(), "Transaction not found") {
		t.Fatalf("expected error message from envelope, got %v", err)
	}
}
