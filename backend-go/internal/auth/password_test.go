package auth

import "testing"

func TestPasswordHashAndVerify(t *testing.T) {
	h, err := HashPassword("correct-horse-battery")
	if err != nil {
		t.Fatal(err)
	}
	if !VerifyPassword(h, "correct-horse-battery") {
		t.Fatal("expected password to verify")
	}
	if VerifyPassword(h, "wrong-password") {
		t.Fatal("wrong password verified")
	}
}
