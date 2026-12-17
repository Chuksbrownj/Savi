package ai

import (
	"bytes"
	"encoding/json"
	"github.com/Chuksbrownj/Savi/backend-go/internal/httpx"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

type Handler struct {
	key      string
	endpoint string
	client   *http.Client
}
type chatRequest struct {
	Message string        `json:"message"`
	History []historyItem `json:"history"`
}
type historyItem struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

func New(key string) *Handler {
	return &Handler{
		key:      key,
		endpoint: "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
		client:   &http.Client{Timeout: 20 * time.Second},
	}
}

// Chat proxies requests to Gemini while keeping the API key server-side.
func (h *Handler) Chat(w http.ResponseWriter, r *http.Request) {
	if h.key == "" {
		httpx.Error(w, 503, "Gemini API key is not configured")
		return
	}
	var in chatRequest
	if json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&in) != nil || strings.TrimSpace(in.Message) == "" {
		httpx.Error(w, 400, "Message is required")
		return
	}
	contents := []map[string]any{}
	for _, x := range in.History {
		role := "model"
		if x.Role == "user" {
			role = "user"
		}
		contents = append(contents, map[string]any{"role": role, "parts": []map[string]string{{"text": x.Content}}})
	}
	contents = append(contents, map[string]any{"role": "user", "parts": []map[string]string{{"text": in.Message}}})
	body, _ := json.Marshal(map[string]any{"contents": contents, "generationConfig": map[string]any{"maxOutputTokens": 1000}})
	base := h.endpoint
	if base == "" {
		base = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"
	}
	endpoint := base + "?key=" + url.QueryEscape(h.key)
	req, err := http.NewRequestWithContext(r.Context(), http.MethodPost, endpoint, bytes.NewReader(body))
	if err != nil {
		httpx.Error(w, 500, "Could not create AI request")
		return
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := h.client.Do(req)
	if err != nil {
		httpx.Error(w, 502, "AI provider unavailable")
		return
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(io.LimitReader(resp.Body, 2<<20))
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		httpx.Error(w, 502, "AI provider returned an error")
		return
	}
	var out struct {
		Candidates []struct {
			Content struct {
				Parts []struct {
					Text string `json:"text"`
				} `json:"parts"`
			} `json:"content"`
		} `json:"candidates"`
	}
	if json.Unmarshal(raw, &out) != nil || len(out.Candidates) == 0 || len(out.Candidates[0].Content.Parts) == 0 {
		httpx.Error(w, 502, "AI provider returned an invalid response")
		return
	}
	httpx.JSON(w, 200, map[string]any{"reply": out.Candidates[0].Content.Parts[0].Text, "timestamp": time.Now().UTC().Format(time.RFC3339)})
}
