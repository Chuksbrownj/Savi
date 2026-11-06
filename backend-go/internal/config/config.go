package config

import (
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"
)

type Config struct {
	Port                       string
	DatabaseURL                string
	JWTSecret                  string
	AccessTokenTTL             time.Duration
	RefreshTokenTTL            time.Duration
	PaymentConfigEncryptionKey string
	PaymentRedirectURL         string
	FlutterwaveWebhookSecret   string
	CronSecret                 string
	GeminiAPIKey               string
	AllowedOrigins             []string
}

func Load() (Config, error) {
	accessMinutes := envInt("ACCESS_TOKEN_TTL_MINUTES", 15)
	refreshDays := envInt("REFRESH_TOKEN_TTL_DAYS", 30)
	c := Config{
		Port: env("PORT", "8080"), DatabaseURL: os.Getenv("DATABASE_URL"), JWTSecret: os.Getenv("JWT_SECRET"),
		AccessTokenTTL:             time.Duration(accessMinutes) * time.Minute,
		RefreshTokenTTL:            time.Duration(refreshDays) * 24 * time.Hour,
		PaymentConfigEncryptionKey: os.Getenv("PAYMENT_CONFIG_ENCRYPTION_KEY"),
		PaymentRedirectURL:         env("PAYMENT_REDIRECT_URL", "http://localhost:3000/payment/callback"),
		FlutterwaveWebhookSecret:   os.Getenv("FLUTTERWAVE_SECRET_HASH"),
		CronSecret:                 os.Getenv("SAVI_CRON_SECRET"),
		GeminiAPIKey:               os.Getenv("GEMINI_API_KEY"),
		AllowedOrigins:             envList("ALLOWED_ORIGINS"),
	}
	if c.DatabaseURL == "" {
		return c, fmt.Errorf("DATABASE_URL is required")
	}
	if c.PaymentConfigEncryptionKey != "" && len(c.PaymentConfigEncryptionKey) != 64 {
		return c, fmt.Errorf("PAYMENT_CONFIG_ENCRYPTION_KEY must be 64 hex characters")
	}
	if len(c.JWTSecret) < 32 {
		return c, fmt.Errorf("JWT_SECRET must be at least 32 characters")
	}
	return c, nil
}
func env(k, d string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return d
}
func envInt(k string, d int) int {
	v, err := strconv.Atoi(env(k, strconv.Itoa(d)))
	if err != nil || v <= 0 {
		return d
	}
	return v
}

func envList(k string) []string {
	raw := strings.TrimSpace(os.Getenv(k))
	if raw == "" {
		return nil
	}
	parts := strings.Split(raw, ",")
	out := make([]string, 0, len(parts))
	for _, p := range parts {
		if v := strings.TrimSpace(p); v != "" {
			out = append(out, v)
		}
	}
	return out
}
