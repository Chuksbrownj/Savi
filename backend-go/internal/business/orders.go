package business

import (
	"github.com/Chuksbrownj/Savi/backend-go/internal/auth"
	"github.com/Chuksbrownj/Savi/backend-go/internal/httpx"
	"net/http"
)

// Orders returns the operational order feed for the caller's business. Admins may view all businesses.
func (h *Handler) Orders(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentClaims(r)
	business, err := businessID(h.db, r)
	if claims.UserType != auth.RoleAdmin && (err != nil || business == "") {
		httpx.Error(w, http.StatusForbidden, "Business access required")
		return
	}
	status := r.URL.Query().Get("status")
	args := []any{}
	where := `o."deletedAt" IS NULL`
	if claims.UserType != auth.RoleAdmin {
		args = append(args, business)
		where += ` AND o."businessId"=$1`
	}
	if status != "" {
		args = append(args, status)
		where += ` AND o."status"=$` + itoa(len(args))
	}
	rows, err := h.db.Query(r.Context(), `
      SELECT o."id",o."orderNumber",o."status",o."paymentStatus",o."paymentMethod",o."deliveryMode",
             o."subtotal"::text,o."deliveryFee"::text,o."total"::text,o."currency",o."scheduledPickupAt",o."scheduledDeliveryAt",
             o."createdAt",u."id",COALESCE(u."fullName",''),COALESCE(u."email",''),COALESCE(u."phone",'')
      FROM "Order" o
      JOIN "CustomerProfile" cp ON cp."id"=o."customerId"
      JOIN "User" u ON u."id"=cp."userId"
      WHERE `+where+` ORDER BY o."createdAt" DESC LIMIT 200`, args...)
	if err != nil {
		httpx.Error(w, 500, "Could not load business orders")
		return
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var id, num, statusV, payStatus, payMethod, deliveryMode, subtotal, fee, total, currency, uid, name, email, phone string
		var pickup, delivery, created any
		if err := rows.Scan(&id, &num, &statusV, &payStatus, &payMethod, &deliveryMode, &subtotal, &fee, &total, &currency, &pickup, &delivery, &created, &uid, &name, &email, &phone); err != nil {
			continue
		}
		out = append(out, map[string]any{"id": id, "orderNumber": num, "status": statusV, "paymentStatus": payStatus, "paymentMethod": payMethod, "deliveryMode": deliveryMode, "subtotal": subtotal, "deliveryFee": fee, "total": total, "currency": currency, "scheduledPickupAt": pickup, "scheduledDeliveryAt": delivery, "createdAt": created, "customer": map[string]any{"user": map[string]any{"id": uid, "fullName": name, "email": email, "phone": phone}}})
	}
	httpx.JSON(w, 200, map[string]any{"orders": out})
}

func itoa(n int) string {
	if n < 10 {
		return string(rune('0' + n))
	}
	return "10"
}
