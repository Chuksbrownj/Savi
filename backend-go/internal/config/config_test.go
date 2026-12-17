package config

import (
	"testing"
	"time"
)

func TestLoadValidationAndDefaults(t *testing.T) {
	t.Setenv("DATABASE_URL", "")
	t.Setenv("JWT_SECRET", "")
	t.Setenv("PAYMENT_CONFIG_ENCRYPTION_KEY", "")
	if _, err := Load(); err == nil {
		t.Fatal("expected error when DATABASE_URL is empty")
	}

	t.Setenv("DATABASE_URL", "postgres://user:pass@localhost:5432/savi")
	t.Setenv("JWT_SECRET", "too-short")
	if _, err := Load(); err == nil {
		t.Fatal("expected error when JWT_SECRET < 32 chars")
	}

	t.Setenv("JWT_SECRET", "0123456789abcdef0123456789abcdef")
	t.Setenv("PAYMENT_CONFIG_ENCRYPTION_KEY", "not64hex")
	if _, err := Load(); err == nil {
		t.Fatal("expected error when PAYMENT_CONFIG_ENCRYPTION_KEY != 64 chars")
	}

	t.Setenv("PAYMENT_CONFIG_ENCRYPTION_KEY", "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef")
	t.Setenv("PORT", "")
	t.Setenv("ACCESS_TOKEN_TTL_MINUTES", "invalid")
	t.Setenv("REFRESH_TOKEN_TTL_DAYS", "14")
	t.Setenv("ALLOWED_ORIGINS", " https://app.savi.ng , , https://business.savi.ng ")

	cfg, err := Load()
	if err != nil {
		t.Fatalf("expected valid config, got %v", err)
	}
	if cfg.Port != "8080" || cfg.AccessTokenTTL != 15*time.Minute || cfg.RefreshTokenTTL != 14*24*time.Hour {
		t.Fatalf("unexpected defaults/TTLs: %+v", cfg)
	}
	if len(cfg.AllowedOrigins) != 2 || cfg.AllowedOrigins[0] != "https://app.savi.ng" || cfg.AllowedOrigins[1] != "https://business.savi.ng" {
		t.Fatalf("unexpected allowed origins: %+v", cfg.AllowedOrigins)
	}
}
