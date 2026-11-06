package payments

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"github.com/Chuksbrownj/Savi/backend-go/internal/auth"
	"github.com/Chuksbrownj/Savi/backend-go/internal/httpx"
	"github.com/Chuksbrownj/Savi/backend-go/internal/money"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"io"
	"net/http"
	"strings"
)

type Handler struct {
	db                                        *pgxpool.Pool
	encryptionKey, redirectURL, webhookSecret string
}

func New(db *pgxpool.Pool, encryptionKey, redirectURL, webhookSecret string) *Handler {
	return &Handler{db: db, encryptionKey: encryptionKey, redirectURL: redirectURL, webhookSecret: webhookSecret}
}
func ref(orderNo string) string {
	b := make([]byte, 4)
	_, _ = rand.Read(b)
	return "SAVI-" + orderNo + "-" + strings.ToUpper(hex.EncodeToString(b))
}

type initializeIn struct {
	OrderID string `json:"orderId"`
	Amount  string `json:"amount"`
}

func (h *Handler) Initialize(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	var in initializeIn
	if json.NewDecoder(r.Body).Decode(&in) != nil || in.OrderID == "" {
		httpx.Error(w, 400, "Invalid payment request")
		return
	}
	var oid, no, status, method, currency, total, pickupFee, returnFee, email, name, phone string
	err := h.db.QueryRow(r.Context(), `SELECT o."id",o."orderNumber",o."status"::text,o."paymentMethod"::text,o."currency",o."total"::text,o."pickupDispatchFee"::text,o."returnDispatchFee"::text,COALESCE(u."email",''),COALESCE(u."fullName",''),COALESCE(u."phone",'') FROM "Order" o JOIN "CustomerProfile" cp ON cp."id"=o."customerId" JOIN "User" u ON u."id"=cp."userId" WHERE o."id"=$1 AND cp."userId"=$2 AND o."deletedAt" IS NULL`, in.OrderID, c.Subject).Scan(&oid, &no, &status, &method, &currency, &total, &pickupFee, &returnFee, &email, &name, &phone)
	if err != nil {
		httpx.Error(w, 404, "Order not found")
		return
	}
	if status == "Completed" || status == "Cancelled" {
		httpx.Error(w, 409, "Order cannot be paid in its current state")
		return
	}
	var paidText string
	_ = h.db.QueryRow(r.Context(), `SELECT COALESCE(SUM("amount"),0)::text FROM "Payment" WHERE "orderId"=$1 AND "status"='Paid'`, oid).Scan(&paidText)
	totalC, _ := money.ParseCents(total)
	paidC, _ := money.ParseCents(paidText)
	pf, _ := money.ParseCents(pickupFee)
	rf, _ := money.ParseCents(returnFee)
	balance := totalC - paidC
	if balance <= 0 {
		httpx.Error(w, 409, "Order is already fully paid")
		return
	}
	dispatchDue := pf + rf - paidC
	if dispatchDue < 0 {
		dispatchDue = 0
	}
	amount := int64(0)
	var e error
	switch method {
	case "Full":
		amount = balance
	case "PayOnDelivery":
		amount = dispatchDue
	case "Part":
		if in.Amount != "" {
			amount, e = money.ParseCents(in.Amount)
		} else {
			amount = dispatchDue
		}
	}
	if e != nil || amount < 0 {
		httpx.Error(w, 400, "Invalid payment amount")
		return
	}
	if amount == 0 {
		httpx.Error(w, 409, "No upfront payment is required for this order. The remaining balance is payable after service.")
		return
	}
	if amount > balance {
		httpx.Error(w, 400, "Payment amount exceeds outstanding balance")
		return
	}
	if method == "Part" && amount < dispatchDue {
		httpx.Error(w, 400, "Part payment must cover the outstanding dispatch fee")
		return
	}
	var providerID, providerName, providerType, encrypted string
	err = h.db.QueryRow(r.Context(), `SELECT "id","name","type"::text,"encryptedConfig" FROM "PaymentProvider" WHERE "isEnabled"=true AND $1=ANY("supportedCurrencies") ORDER BY "isDefault" DESC,("type"='Flutterwave') DESC LIMIT 1`, currency).Scan(&providerID, &providerName, &providerType, &encrypted)
	if err != nil {
		httpx.Error(w, 503, "No active payment provider is configured")
		return
	}
	if providerType != "Flutterwave" {
		httpx.Error(w, 503, "Configured payment provider adapter is not implemented in Go yet")
		return
	}
	cfg, err := decryptProviderConfig(encrypted, h.encryptionKey)
	if err != nil || cfg["secretKey"] == "" {
		httpx.Error(w, 503, "Flutterwave is not configured correctly")
		return
	}
	reference := ref(no)
	var paymentID string
	err = h.db.QueryRow(r.Context(), `INSERT INTO "Payment" ("id","orderId","provider","providerConfigId","providerReference","amount","currency","method","status","createdAt","updatedAt") VALUES(gen_random_uuid(),$1,$2,$3,$4,$5::numeric,$6,$7::"PaymentMethod",'Pending',NOW(),NOW()) RETURNING "id"`, oid, providerType, providerID, reference, money.Decimal(amount), currency, method).Scan(&paymentID)
	if err != nil {
		httpx.Error(w, 500, "Could not create payment")
		return
	}
	link, err := NewFlutterwave(cfg["secretKey"]).Initialize(r.Context(), reference, money.Decimal(amount), currency, h.redirectURL, email, name, phone, map[string]string{"orderId": oid, "paymentId": paymentID, "orderNumber": no})
	if err != nil {
		_, _ = h.db.Exec(r.Context(), `UPDATE "Payment" SET "status"='Failed',"rawPayload"=jsonb_build_object('error',$2::text),"updatedAt"=NOW() WHERE "id"=$1`, paymentID, err.Error())
		httpx.Error(w, 502, "Payment provider initialization failed")
		return
	}
	httpx.JSON(w, 201, map[string]any{"payment": map[string]any{"id": paymentID, "reference": reference, "amount": money.Decimal(amount), "currency": currency, "provider": providerName}, "checkoutUrl": link, "balanceBefore": money.Decimal(balance)})
}

type verifyIn struct {
	Reference     string `json:"reference"`
	TransactionID string `json:"transactionId"`
}

func (h *Handler) Verify(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	var in verifyIn
	if json.NewDecoder(r.Body).Decode(&in) != nil || in.Reference == "" || in.TransactionID == "" {
		httpx.Error(w, 400, "Invalid verification request")
		return
	}
	var pid, encrypted, ptype string
	err := h.db.QueryRow(r.Context(), `SELECT p."id",pp."encryptedConfig",pp."type"::text FROM "Payment" p JOIN "PaymentProvider" pp ON pp."id"=p."providerConfigId" JOIN "Order" o ON o."id"=p."orderId" JOIN "CustomerProfile" cp ON cp."id"=o."customerId" WHERE p."providerReference"=$1 AND cp."userId"=$2`, in.Reference, c.Subject).Scan(&pid, &encrypted, &ptype)
	if err != nil {
		httpx.Error(w, 404, "Payment not found")
		return
	}
	if ptype != "Flutterwave" {
		httpx.Error(w, 503, "Payment provider adapter not implemented")
		return
	}
	cfg, err := decryptProviderConfig(encrypted, h.encryptionKey)
	if err != nil {
		httpx.Error(w, 500, "Provider configuration error")
		return
	}
	v, err := NewFlutterwave(cfg["secretKey"]).Verify(r.Context(), in.TransactionID)
	if err != nil {
		httpx.Error(w, 502, "Payment verification failed")
		return
	}
	res, err := h.reconcile(r, pid, v)
	if err != nil {
		httpx.Error(w, 500, "Could not reconcile payment")
		return
	}
	httpx.JSON(w, 200, res)
}
func (h *Handler) reconcile(r *http.Request, paymentID string, v Verified) (map[string]any, error) {
	tx, err := h.db.Begin(r.Context())
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(r.Context())
	var oid, expected, currency, reference, pstatus, total, pickup, ret, ostatus string
	err = tx.QueryRow(r.Context(), `SELECT p."orderId",p."amount"::text,p."currency",COALESCE(p."providerReference",''),p."status"::text,o."total"::text,o."pickupDispatchFee"::text,o."returnDispatchFee"::text,o."status"::text FROM "Payment" p JOIN "Order" o ON o."id"=p."orderId" WHERE p."id"=$1 FOR UPDATE OF p,o`, paymentID).Scan(&oid, &expected, &currency, &reference, &pstatus, &total, &pickup, &ret, &ostatus)
	if err != nil {
		return nil, err
	}
	exp, _ := money.ParseCents(expected)
	actual, e := money.ParseCents(v.Amount)
	valid := e == nil && v.Status == "successful" && v.Reference == reference && strings.EqualFold(v.Currency, currency) && actual >= exp
	if !valid {
		_, _ = tx.Exec(r.Context(), `INSERT INTO "PaymentDiscrepancy" ("id","paymentId","providerReference","expectedAmount","actualAmount","description","createdAt","updatedAt") VALUES(gen_random_uuid(),$1,$2,$3::numeric,$4::numeric,$5,NOW(),NOW())`, paymentID, v.Reference, expected, v.Amount, fmt.Sprintf("Verification mismatch: status=%s, currency=%s, reference=%s", v.Status, v.Currency, v.Reference))
		if err = tx.Commit(r.Context()); err != nil {
			return nil, err
		}
		return map[string]any{"ok": false, "reason": "verification_mismatch"}, nil
	}
	if pstatus == "Paid" {
		return map[string]any{"ok": true, "duplicate": true}, tx.Commit(r.Context())
	}
	_, err = tx.Exec(r.Context(), `UPDATE "Payment" SET "status"='Paid',"paidAt"=NOW(),"providerTransactionId"=$2,"rawPayload"=$3::jsonb,"updatedAt"=NOW() WHERE "id"=$1`, paymentID, v.TransactionID, string(v.Raw))
	if err != nil {
		return nil, err
	}
	var paidText string
	if err = tx.QueryRow(r.Context(), `SELECT COALESCE(SUM("amount"),0)::text FROM "Payment" WHERE "orderId"=$1 AND "status"='Paid'`, oid).Scan(&paidText); err != nil {
		return nil, err
	}
	paid, _ := money.ParseCents(paidText)
	tot, _ := money.ParseCents(total)
	pf, _ := money.ParseCents(pickup)
	rf, _ := money.ParseCents(ret)
	fully := paid >= tot
	upfront := paid >= pf+rf
	orderPayment := "PartiallyPaid"
	if fully {
		orderPayment = "Paid"
	}
	if upfront && ostatus == "AwaitingPayment" {
		_, err = tx.Exec(r.Context(), `UPDATE "Order" SET "paymentStatus"=$2::"PaymentStatus","status"='PaymentConfirmed',"updatedAt"=NOW() WHERE "id"=$1`, oid, orderPayment)
		if err == nil {
			_, err = tx.Exec(r.Context(), `INSERT INTO "OrderTimeline" ("id","orderId","status","notes","createdAt") VALUES(gen_random_uuid(),$1,'PaymentConfirmed',$2,NOW())`, oid, map[bool]string{true: "Payment verified in full.", false: "Required upfront payment verified; balance remains due."}[fully])
		}
		if err == nil {
			_, err = tx.Exec(r.Context(), `INSERT INTO "OrderStatusHistory" ("id","orderId","fromStatus","toStatus","actorType","notes","createdAt") VALUES(gen_random_uuid(),$1,'AwaitingPayment','PaymentConfirmed','System','Verified by payment provider.',NOW())`, oid)
		}
	} else {
		_, err = tx.Exec(r.Context(), `UPDATE "Order" SET "paymentStatus"=$2::"PaymentStatus","updatedAt"=NOW() WHERE "id"=$1`, oid, orderPayment)
	}
	if err != nil {
		return nil, err
	}
	if err = tx.Commit(r.Context()); err != nil {
		return nil, err
	}
	bal := tot - paid
	if bal < 0 {
		bal = 0
	}
	return map[string]any{"ok": true, "paidTotal": money.Decimal(paid), "balance": money.Decimal(bal), "fullyPaid": fully}, nil
}
func (h *Handler) Webhook(w http.ResponseWriter, r *http.Request) {
	raw, err := io.ReadAll(io.LimitReader(r.Body, 2<<20))
	if err != nil {
		httpx.Error(w, 400, "Invalid body")
		return
	}
	sig := r.Header.Get("flutterwave-signature")
	legacy := r.Header.Get("verif-hash")
	mac := hmac.New(sha256.New, []byte(h.webhookSecret))
	mac.Write(raw)
	expected := fmt.Sprintf("%x", mac.Sum(nil)) // also accept base64-style signature below via helper
	valid := h.webhookSecret != "" && (secureEqual(sig, expected) || secureEqual(legacy, h.webhookSecret) || verifyBase64HMAC(sig, h.webhookSecret, raw))
	if !valid {
		httpx.Error(w, 401, "Invalid webhook signature")
		return
	}
	var p struct {
		Event string `json:"event"`
		Data  struct {
			ID     any    `json:"id"`
			Status string `json:"status"`
			TxRef  string `json:"tx_ref"`
		} `json:"data"`
	}
	if json.Unmarshal(raw, &p) != nil {
		httpx.Error(w, 400, "Invalid JSON")
		return
	}
	tid := fmt.Sprint(p.Data.ID)
	if tid == "<nil>" || tid == "" {
		httpx.JSON(w, 200, map[string]any{"received": true})
		return
	}
	key := fmt.Sprintf("flutterwave:%s:%s:%s", p.Event, tid, p.Data.Status)
	var eventID string
	err = h.db.QueryRow(r.Context(), `INSERT INTO "PaymentWebhookEvent" ("id","provider","eventKey","providerTransactionId","eventType","status","payload","createdAt") VALUES(gen_random_uuid(),'Flutterwave',$1,$2,$3,$4,$5::jsonb,NOW()) ON CONFLICT ("eventKey") DO NOTHING RETURNING "id"`, key, tid, p.Event, p.Data.Status, string(raw)).Scan(&eventID)
	if err == pgx.ErrNoRows {
		httpx.JSON(w, 200, map[string]any{"received": true, "duplicate": true})
		return
	}
	if err != nil {
		httpx.Error(w, 500, "Could not record webhook")
		return
	}
	if strings.ToLower(p.Data.Status) != "successful" {
		_, _ = h.db.Exec(r.Context(), `UPDATE "PaymentWebhookEvent" SET "processedAt"=NOW() WHERE "id"=$1`, eventID)
		httpx.JSON(w, 200, map[string]any{"received": true})
		return
	}
	var pid, encrypted string
	err = h.db.QueryRow(r.Context(), `SELECT p."id",pp."encryptedConfig" FROM "Payment" p JOIN "PaymentProvider" pp ON pp."id"=p."providerConfigId" WHERE p."providerReference"=$1`, p.Data.TxRef).Scan(&pid, &encrypted)
	if err != nil {
		httpx.JSON(w, 200, map[string]any{"received": true, "unmatched": true})
		return
	}
	cfg, err := decryptProviderConfig(encrypted, h.encryptionKey)
	if err != nil {
		httpx.Error(w, 500, "Provider configuration error")
		return
	}
	v, err := NewFlutterwave(cfg["secretKey"]).Verify(r.Context(), tid)
	if err != nil {
		httpx.Error(w, 502, "Webhook verification failed")
		return
	}
	if _, err = h.reconcile(r, pid, v); err != nil {
		httpx.Error(w, 500, "Webhook reconciliation failed")
		return
	}
	_, _ = h.db.Exec(r.Context(), `UPDATE "PaymentWebhookEvent" SET "processedAt"=NOW() WHERE "id"=$1`, eventID)
	httpx.JSON(w, 200, map[string]any{"received": true})
}

func secureEqual(a, b string) bool {
	if len(a) != len(b) || len(a) == 0 {
		return false
	}
	return subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1
}
func verifyBase64HMAC(signature, secret string, raw []byte) bool {
	if signature == "" || secret == "" {
		return false
	}
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write(raw)
	expected := base64.StdEncoding.EncodeToString(mac.Sum(nil))
	return secureEqual(signature, expected)
}
