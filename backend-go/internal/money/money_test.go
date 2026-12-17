package money

import "testing"

func TestParseCentsAndDecimal(t *testing.T) {
	cases := []struct {
		in   string
		want int64
		dec  string
	}{
		{"0", 0, "0.00"},
		{"1500", 150000, "1500.00"},
		{"1500.5", 150050, "1500.50"},
		{" 7500.25 ", 750025, "7500.25"},
		{"-250.05", -25005, "-250.05"},
	}
	for _, tc := range cases {
		got, err := ParseCents(tc.in)
		if err != nil || got != tc.want {
			t.Fatalf("ParseCents(%q) = (%d, %v), want %d", tc.in, got, err, tc.want)
		}
		if d := Decimal(got); d != tc.dec {
			t.Fatalf("Decimal(%d) = %q, want %q", got, d, tc.dec)
		}
	}
	if _, err := ParseCents("abc"); err == nil {
		t.Fatal("expected error for non-numeric input")
	}
}

func TestApplyPercent(t *testing.T) {
	got, err := ApplyPercent(150000, "20")
	if err != nil || got != 180000 {
		t.Fatalf("expected 180000, got (%d, %v)", got, err)
	}
	got, err = ApplyPercent(100000, "0")
	if err != nil || got != 100000 {
		t.Fatalf("expected 100000, got (%d, %v)", got, err)
	}
	got, err = ApplyPercent(10001, "15.5")
	if err != nil || got != 11551 {
		t.Fatalf("expected rounded 11551, got (%d, %v)", got, err)
	}
	if _, err := ApplyPercent(10000, "bad"); err == nil {
		t.Fatal("expected error for invalid surcharge")
	}
}
