package tracking

import "math"

const earthRadiusKm = 6371.0088

func ValidCoordinate(lat, lng float64) bool {
	return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
}
func DistanceKm(lat1, lng1, lat2, lng2 float64) float64 {
	toRad := math.Pi / 180
	p1, p2 := lat1*toRad, lat2*toRad
	dp, dl := (lat2-lat1)*toRad, (lng2-lng1)*toRad
	a := math.Sin(dp/2)*math.Sin(dp/2) + math.Cos(p1)*math.Cos(p2)*math.Sin(dl/2)*math.Sin(dl/2)
	return earthRadiusKm * 2 * math.Atan2(math.Sqrt(a), math.Sqrt(1-a))
}
func EstimateMinutes(distanceKm float64) int {
	if distanceKm <= 0 {
		return 0
	}
	// MVP estimate only: 25km/h urban average + 3 minutes handling buffer.
	return int(math.Ceil(distanceKm/25*60)) + 3
}
