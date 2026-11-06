package auth

import (
	"testing"
	"time"
)

func TestAccessTokenRoundTrip(t *testing.T) {
	m := NewTokenManager("12345678901234567890123456789012", time.Minute, time.Hour)
	tok, err := m.AccessToken(User{ID: "user-1", Email: "a@example.com", UserType: RoleCustomer})
	if err != nil {
		t.Fatal(err)
	}
	c, err := m.ParseAccess(tok)
	if err != nil {
		t.Fatal(err)
	}
	if c.Subject != "user-1" || c.UserType != RoleCustomer {
		t.Fatalf("unexpected claims: %#v", c)
	}
}
func TestRefreshTokensAreRandom(t *testing.T) {
	m := NewTokenManager("12345678901234567890123456789012", time.Minute, time.Hour)
	a, ah, _, _ := m.NewRefresh()
	b, bh, _, _ := m.NewRefresh()
	if a == b || ah == bh {
		t.Fatal("refresh tokens must be unique")
	}
	if HashRefresh(a) != ah {
		t.Fatal("refresh hash mismatch")
	}
}
