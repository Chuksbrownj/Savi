package payments

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

type Flutterwave struct {
	secret  string
	baseURL string
	client  *http.Client
}
type Verified struct {
	TransactionID, Reference, Currency, Status string
	Amount                                     string
	Raw                                        json.RawMessage
}

func NewFlutterwave(secret string) *Flutterwave {
	return &Flutterwave{secret: secret, baseURL: "https://api.flutterwave.com/v3", client: &http.Client{Timeout: 20 * time.Second}}
}
func (f *Flutterwave) request(ctx context.Context, method, path string, body any) ([]byte, error) {
	var rd io.Reader
	if body != nil {
		b, _ := json.Marshal(body)
		rd = bytes.NewReader(b)
	}
	base := f.baseURL
	if base == "" {
		base = "https://api.flutterwave.com/v3"
	}
	req, err := http.NewRequestWithContext(ctx, method, base+path, rd)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+f.secret)
	req.Header.Set("Content-Type", "application/json")
	resp, err := f.client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	b, _ := io.ReadAll(io.LimitReader(resp.Body, 2<<20))
	var envelope struct {
		Status  string `json:"status"`
		Message string `json:"message"`
	}
	_ = json.Unmarshal(b, &envelope)
	if resp.StatusCode < 200 || resp.StatusCode >= 300 || envelope.Status == "error" {
		if envelope.Message != "" {
			return nil, fmt.Errorf("flutterwave: %s", envelope.Message)
		}
		return nil, fmt.Errorf("flutterwave request failed (%d)", resp.StatusCode)
	}
	return b, nil
}
func (f *Flutterwave) Initialize(ctx context.Context, reference, amount, currency, redirectURL, email, name, phone string, meta map[string]string) (string, error) {
	payload := map[string]any{"tx_ref": reference, "amount": amount, "currency": currency, "redirect_url": redirectURL, "customer": map[string]string{"email": email, "name": name, "phonenumber": phone}, "meta": meta, "customizations": map[string]string{"title": "Savi Laundry", "description": "Laundry and dispatch payment"}}
	b, err := f.request(ctx, "POST", "/payments", payload)
	if err != nil {
		return "", err
	}
	var x struct {
		Data struct {
			Link string `json:"link"`
		} `json:"data"`
	}
	if json.Unmarshal(b, &x) != nil || x.Data.Link == "" {
		return "", fmt.Errorf("flutterwave did not return a checkout URL")
	}
	return x.Data.Link, nil
}
func (f *Flutterwave) Verify(ctx context.Context, transactionID string) (Verified, error) {
	b, err := f.request(ctx, "GET", "/transactions/"+url.PathEscape(transactionID)+"/verify", nil)
	if err != nil {
		return Verified{}, err
	}
	var x struct {
		Data struct {
			ID       any         `json:"id"`
			TxRef    string      `json:"tx_ref"`
			Amount   json.Number `json:"amount"`
			Currency string      `json:"currency"`
			Status   string      `json:"status"`
		} `json:"data"`
	}
	dec := json.NewDecoder(bytes.NewReader(b))
	dec.UseNumber()
	if dec.Decode(&x) != nil {
		return Verified{}, fmt.Errorf("invalid flutterwave verification response")
	}
	id := fmt.Sprint(x.Data.ID)
	return Verified{TransactionID: id, Reference: x.Data.TxRef, Amount: x.Data.Amount.String(), Currency: strings.ToUpper(x.Data.Currency), Status: strings.ToLower(x.Data.Status), Raw: b}, nil
}
