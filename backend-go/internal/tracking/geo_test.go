package tracking

import "testing"

func TestCoordinates(t *testing.T) {
	if !ValidCoordinate(6.5244, 3.3792) || ValidCoordinate(91, 0) || ValidCoordinate(0, 181) {
		t.Fatal("coordinate validation failed")
	}
}
func TestDistance(t *testing.T) {
	d := DistanceKm(6.5244, 3.3792, 6.6018, 3.3515)
	if d < 8 || d > 10 {
		t.Fatalf("unexpected distance %.2f", d)
	}
	if EstimateMinutes(d) <= 3 {
		t.Fatal("eta invalid")
	}
}
