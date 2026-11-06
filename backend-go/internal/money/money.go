package money

import (
	"fmt"
	"strconv"
	"strings"
)

// ParseCents converts a PostgreSQL NUMERIC text value to integer minor units.
// Savi stores NGN monetary values with two decimal places and never uses float64 for calculations.
func ParseCents(s string) (int64, error) {
	s = strings.TrimSpace(s)
	neg := strings.HasPrefix(s, "-")
	if neg {
		s = strings.TrimPrefix(s, "-")
	}
	p := strings.SplitN(s, ".", 2)
	whole, err := strconv.ParseInt(p[0], 10, 64)
	if err != nil {
		return 0, err
	}
	frac := "00"
	if len(p) == 2 {
		frac = p[1] + "00"
		frac = frac[:2]
	}
	f, err := strconv.ParseInt(frac, 10, 64)
	if err != nil {
		return 0, err
	}
	n := whole*100 + f
	if neg {
		n = -n
	}
	return n, nil
}
func Decimal(cents int64) string { return fmt.Sprintf("%d.%02d", cents/100, abs(cents%100)) }
func abs(v int64) int64 {
	if v < 0 {
		return -v
	}
	return v
}
func ApplyPercent(base int64, percentText string) (int64, error) {
	p, err := ParseCents(percentText)
	if err != nil {
		return 0, err
	} // percent * 100
	// rounded: base * (10000+p) / 10000
	num := base * (10000 + p)
	return (num + 5000) / 10000, nil
}
