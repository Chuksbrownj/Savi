package tracking

import (
	"encoding/json"
	"github.com/Chuksbrownj/Savi/backend-go/internal/auth"
	"github.com/Chuksbrownj/Savi/backend-go/internal/httpx"
	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"net/http"
	"strconv"
	"time"
)

type Handler struct{ db *pgxpool.Pool }

func New(db *pgxpool.Pool) *Handler { return &Handler{db: db} }

type pingInput struct {
	DispatchTaskID string     `json:"dispatchTaskId"`
	Lat            float64    `json:"lat"`
	Lng            float64    `json:"lng"`
	AccuracyMeters *float64   `json:"accuracyMeters"`
	Heading        *float64   `json:"heading"`
	SpeedMps       *float64   `json:"speedMps"`
	CapturedAt     *time.Time `json:"capturedAt"`
}

func (h *Handler) UpdateLocation(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	var in pingInput
	if json.NewDecoder(r.Body).Decode(&in) != nil || in.DispatchTaskID == "" || !ValidCoordinate(in.Lat, in.Lng) {
		httpx.Error(w, 400, "Invalid location payload")
		return
	}
	if in.AccuracyMeters != nil && (*in.AccuracyMeters < 0 || *in.AccuracyMeters > 5000) {
		httpx.Error(w, 400, "Invalid location accuracy")
		return
	}
	captured := time.Now().UTC()
	if in.CapturedAt != nil {
		captured = in.CapturedAt.UTC()
	}
	if captured.After(time.Now().Add(5 * time.Minute)) {
		httpx.Error(w, 400, "Location timestamp is in the future")
		return
	}
	var riderID, status string
	err := h.db.QueryRow(r.Context(), `SELECT dr.id, dt.status::text FROM "DispatchRiderProfile" dr JOIN "DispatchTask" dt ON dt."riderId"=dr.id WHERE dr."userId"=$1 AND dr."isActive"=true AND dt.id=$2`, c.Subject, in.DispatchTaskID).Scan(&riderID, &status)
	if err != nil || (status != "Accepted" && status != "InProgress") {
		httpx.Error(w, 403, "Location updates are allowed only for your active accepted job")
		return
	}
	tx, err := h.db.Begin(r.Context())
	if err != nil {
		httpx.Error(w, 500, "Database error")
		return
	}
	defer tx.Rollback(r.Context())
	_, err = tx.Exec(r.Context(), `INSERT INTO "RiderLocationPing" (id,"riderId","dispatchTaskId",lat,lng,"accuracyMeters",heading,"speedMps","capturedAt","createdAt") VALUES (gen_random_uuid()::text,$1,$2,$3,$4,$5,$6,$7,$8,now())`, riderID, in.DispatchTaskID, in.Lat, in.Lng, in.AccuracyMeters, in.Heading, in.SpeedMps, captured)
	if err == nil {
		_, err = tx.Exec(r.Context(), `UPDATE "DispatchRiderProfile" SET "currentLat"=$1,"currentLng"=$2,"updatedAt"=now() WHERE id=$3`, in.Lat, in.Lng, riderID)
	}
	if err != nil {
		httpx.Error(w, 500, "Could not save location")
		return
	}
	if tx.Commit(r.Context()) != nil {
		httpx.Error(w, 500, "Could not save location")
		return
	}
	httpx.JSON(w, 201, map[string]any{"ok": true, "capturedAt": captured})
}

func (h *Handler) OrderTracking(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	id := chi.URLParam(r, "id")
	if id == "" {
		id = r.PathValue("id")
	}
	var orderNo, status, mode string
	var plat, plng, dlat, dlng *float64
	err := h.db.QueryRow(r.Context(), `SELECT o."orderNumber",o.status::text,o."deliveryMode"::text,pa.lat,pa.lng,da.lat,da.lng FROM "Order" o JOIN "CustomerProfile" cp ON cp.id=o."customerId" JOIN "Address" pa ON pa.id=o."pickupAddressId" JOIN "Address" da ON da.id=o."deliveryAddressId" WHERE o.id=$1 AND cp."userId"=$2 AND o."deletedAt" IS NULL`, id, c.Subject).Scan(&orderNo, &status, &mode, &plat, &plng, &dlat, &dlng)
	if err != nil {
		httpx.Error(w, 404, "Order not found")
		return
	}
	resp := map[string]any{"orderId": id, "orderNumber": orderNo, "status": status, "deliveryMode": mode, "liveLocation": nil, "eta": nil}
	// Privacy: rider coordinates are exposed to the owning customer only during active movement states.
	if status == "PickupInProgress" || status == "OutForDelivery" {
		typ := "Pickup"
		if status == "OutForDelivery" {
			typ = "Delivery"
		}
		var lat, lng float64
		var accuracy *float64
		var captured time.Time
		var riderName, vehicleType, plate string
		e := h.db.QueryRow(r.Context(), `SELECT p.lat,p.lng,p."accuracyMeters",p."capturedAt",COALESCE(u."fullName",COALESCE(u."email",'Dispatch Rider')),COALESCE(v.type,''),COALESCE(v."plateNumber",'') FROM "DispatchTask" dt JOIN "DispatchRiderProfile" dr ON dr.id=dt."riderId" JOIN "User" u ON u.id=dr."userId" LEFT JOIN "Vehicle" v ON v.id=dr."vehicleId" JOIN LATERAL (SELECT * FROM "RiderLocationPing" rp WHERE rp."dispatchTaskId"=dt.id ORDER BY rp."capturedAt" DESC LIMIT 1) p ON true WHERE dt."orderId"=$1 AND dt.type::text=$2 AND dt.status::text IN ('Accepted','InProgress','Completed') ORDER BY dt."createdAt" DESC LIMIT 1`, id, typ).Scan(&lat, &lng, &accuracy, &captured, &riderName, &vehicleType, &plate)
		if e == nil && time.Since(captured) <= 15*time.Minute {
			resp["liveLocation"] = map[string]any{"lat": lat, "lng": lng, "accuracyMeters": accuracy, "capturedAt": captured, "riderName": riderName, "vehicleType": vehicleType, "plateNumber": plate}
			var targetLat, targetLng *float64
			if status == "PickupInProgress" {
				targetLat, targetLng = plat, plng
			} else {
				targetLat, targetLng = dlat, dlng
			}
			if targetLat != nil && targetLng != nil {
				d := DistanceKm(lat, lng, *targetLat, *targetLng)
				resp["eta"] = map[string]any{"distanceKm": mathRound(d, 2), "estimatedMinutes": EstimateMinutes(d), "method": "straight-line-mvp"}
			}
		}
	}
	httpx.JSON(w, 200, resp)
}
func mathRound(v float64, n int) float64 {
	p := 1.0
	for i := 0; i < n; i++ {
		p *= 10
	}
	return float64(int(v*p+0.5)) / p
}

func (h *Handler) BusinessTracking(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	limit := 50
	if x, _ := strconv.Atoi(r.URL.Query().Get("limit")); x > 0 && x <= 100 {
		limit = x
	}
	rows, err := h.db.Query(r.Context(), `SELECT dt.id,dt."orderId",o."orderNumber",dt.type::text,dt.status::text,COALESCE(u."fullName",COALESCE(u."email",'Dispatch Rider')),dr."currentLat",dr."currentLng",p."capturedAt" FROM "DispatchTask" dt JOIN "Order" o ON o.id=dt."orderId" JOIN "Business" b ON b.id=dt."businessId" LEFT JOIN "StaffProfile" sp ON sp."businessId"=b.id AND sp."userId"=$1 AND sp."isActive"=true LEFT JOIN "DispatchRiderProfile" dr ON dr.id=dt."riderId" LEFT JOIN "User" u ON u.id=dr."userId" LEFT JOIN LATERAL (SELECT "capturedAt" FROM "RiderLocationPing" rp WHERE rp."dispatchTaskId"=dt.id ORDER BY "capturedAt" DESC LIMIT 1) p ON true WHERE (b."ownerUserId"=$1 OR sp."userId" IS NOT NULL OR $2='Admin') AND dt.status::text IN ('Pending','Assigned','Accepted','InProgress') ORDER BY dt."updatedAt" DESC LIMIT $3`, c.Subject, c.UserType, limit)
	if err != nil {
		httpx.Error(w, 500, "Could not load tracking")
		return
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var task, orderID, orderNo, typ, st, name string
		var lat, lng *float64
		var captured *time.Time
		if rows.Scan(&task, &orderID, &orderNo, &typ, &st, &name, &lat, &lng, &captured) == nil {
			out = append(out, map[string]any{"taskId": task, "orderId": orderID, "orderNumber": orderNo, "type": typ, "status": st, "riderName": name, "lat": lat, "lng": lng, "capturedAt": captured})
		}
	}
	httpx.JSON(w, 200, map[string]any{"items": out})
}
