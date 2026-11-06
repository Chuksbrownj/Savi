package payments

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"strings"
)

func decryptProviderConfig(payload, keyHex string) (map[string]string, error) {
	key, err := hex.DecodeString(keyHex)
	if err != nil || len(key) != 32 {
		return nil, errors.New("PAYMENT_CONFIG_ENCRYPTION_KEY must be 64 hex characters")
	}
	parts := strings.Split(payload, ".")
	if len(parts) != 3 {
		return nil, errors.New("invalid encrypted provider configuration")
	}
	iv, e1 := base64.StdEncoding.DecodeString(parts[0])
	tag, e2 := base64.StdEncoding.DecodeString(parts[1])
	enc, e3 := base64.StdEncoding.DecodeString(parts[2])
	if e1 != nil || e2 != nil || e3 != nil {
		return nil, errors.New("invalid encrypted provider configuration")
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return nil, err
	}
	// Node stores ciphertext and auth tag separately; Go expects tag appended.
	plain, err := gcm.Open(nil, iv, append(enc, tag...), nil)
	if err != nil {
		return nil, errors.New("could not decrypt provider configuration")
	}
	out := map[string]string{}
	if json.Unmarshal(plain, &out) != nil {
		return nil, errors.New("invalid provider configuration JSON")
	}
	return out, nil
}

// EncryptProviderConfig encrypts payment-provider credentials with AES-256-GCM.
// The API never returns the encrypted payload or plaintext credentials.
func EncryptProviderConfig(values map[string]string, keyHex string) (string, error) {
	key, err := hex.DecodeString(keyHex)
	if err != nil || len(key) != 32 {
		return "", errors.New("PAYMENT_CONFIG_ENCRYPTION_KEY must be 64 hex characters")
	}
	plain, err := json.Marshal(values)
	if err != nil {
		return "", err
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return "", err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}
	iv := make([]byte, gcm.NonceSize())
	if _, err = rand.Read(iv); err != nil {
		return "", err
	}
	sealed := gcm.Seal(nil, iv, plain, nil)
	tagSize := gcm.Overhead()
	enc, tag := sealed[:len(sealed)-tagSize], sealed[len(sealed)-tagSize:]
	return base64.StdEncoding.EncodeToString(iv) + "." + base64.StdEncoding.EncodeToString(tag) + "." + base64.StdEncoding.EncodeToString(enc), nil
}
