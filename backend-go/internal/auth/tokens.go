package auth

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"fmt"
	"github.com/golang-jwt/jwt/v5"
	"time"
)

type Claims struct {
	UserType string `json:"userType"`
	Email    string `json:"email,omitempty"`
	jwt.RegisteredClaims
}

type TokenManager struct {
	secret                []byte
	accessTTL, refreshTTL time.Duration
}

func NewTokenManager(secret string, accessTTL, refreshTTL time.Duration) *TokenManager {
	return &TokenManager{[]byte(secret), accessTTL, refreshTTL}
}
func (m *TokenManager) AccessToken(u User) (string, error) {
	now := time.Now()
	c := Claims{UserType: u.UserType, Email: u.Email, RegisteredClaims: jwt.RegisteredClaims{Subject: u.ID, IssuedAt: jwt.NewNumericDate(now), ExpiresAt: jwt.NewNumericDate(now.Add(m.accessTTL))}}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, c).SignedString(m.secret)
}
func (m *TokenManager) ParseAccess(token string) (*Claims, error) {
	parsed, err := jwt.ParseWithClaims(token, &Claims{}, func(t *jwt.Token) (any, error) {
		if t.Method.Alg() != jwt.SigningMethodHS256.Alg() {
			return nil, fmt.Errorf("unexpected signing method")
		}
		return m.secret, nil
	})
	if err != nil || !parsed.Valid {
		return nil, fmt.Errorf("invalid access token")
	}
	c, ok := parsed.Claims.(*Claims)
	if !ok || c.Subject == "" {
		return nil, fmt.Errorf("invalid access token")
	}
	return c, nil
}
func (m *TokenManager) NewRefresh() (raw, hash string, expires time.Time, err error) {
	b := make([]byte, 48)
	if _, err = rand.Read(b); err != nil {
		return
	}
	raw = base64.RawURLEncoding.EncodeToString(b)
	sum := sha256.Sum256([]byte(raw))
	hash = hex.EncodeToString(sum[:])
	expires = time.Now().Add(m.refreshTTL)
	return
}
func HashRefresh(raw string) string {
	sum := sha256.Sum256([]byte(raw))
	return hex.EncodeToString(sum[:])
}
