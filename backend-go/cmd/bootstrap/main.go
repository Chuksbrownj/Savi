package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"strings"

	"github.com/Chuksbrownj/Savi/backend-go/internal/auth"
	"github.com/Chuksbrownj/Savi/backend-go/internal/database"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Bootstraps initial roles, Admin, BusinessOwner, Branch, services, and optional Rider from env vars.
func main() {
	ctx := context.Background()
	dbURL := strings.TrimSpace(os.Getenv("DATABASE_URL"))
	if dbURL == "" {
		log.Fatal("DATABASE_URL is required")
	}
	adminEmail := strings.ToLower(strings.TrimSpace(os.Getenv("BOOTSTRAP_ADMIN_EMAIL")))
	adminPass := os.Getenv("BOOTSTRAP_ADMIN_PASSWORD")
	adminName := envOr("BOOTSTRAP_ADMIN_NAME", "Savi Super Admin")

	ownerEmail := strings.ToLower(strings.TrimSpace(os.Getenv("BOOTSTRAP_OWNER_EMAIL")))
	ownerPass := os.Getenv("BOOTSTRAP_OWNER_PASSWORD")
	ownerName := envOr("BOOTSTRAP_OWNER_NAME", "Savi Business Owner")
	bizName := envOr("BOOTSTRAP_BUSINESS_NAME", "Savi Laundry Hub")
	branchName := envOr("BOOTSTRAP_BRANCH_NAME", "Main Lagos Hub")
	branchStreet := envOr("BOOTSTRAP_BRANCH_ADDRESS", "14 Admiralty Way, Lekki Phase 1")
	branchCity := envOr("BOOTSTRAP_BRANCH_CITY", "Lagos")

	if !strings.Contains(adminEmail, "@") || len(adminPass) < 10 {
		log.Fatal("BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD (min 10 chars) are required")
	}
	if !strings.Contains(ownerEmail, "@") || len(ownerPass) < 10 {
		log.Fatal("BOOTSTRAP_OWNER_EMAIL and BOOTSTRAP_OWNER_PASSWORD (min 10 chars) are required")
	}

	pool, err := database.Open(ctx, dbURL)
	if err != nil {
		log.Fatal(err)
	}
	defer pool.Close()

	ensureRoles(ctx, pool)
	adminID := ensureUser(ctx, pool, adminName, adminEmail, os.Getenv("BOOTSTRAP_ADMIN_PHONE"), adminPass, "Admin")
	ownerID := ensureUser(ctx, pool, ownerName, ownerEmail, os.Getenv("BOOTSTRAP_OWNER_PHONE"), ownerPass, "BusinessOwner")
	bizID := ensureBusiness(ctx, pool, bizName, ownerID, ownerEmail)
	branchID := ensureBranch(ctx, pool, bizID, branchName, branchStreet, branchCity)
	ensureDispatchFee(ctx, pool, bizID)
	ensureStarterServices(ctx, pool, bizID)

	riderEmail := strings.ToLower(strings.TrimSpace(os.Getenv("BOOTSTRAP_RIDER_EMAIL")))
	riderPass := os.Getenv("BOOTSTRAP_RIDER_PASSWORD")
	if riderEmail != "" {
		if len(riderPass) < 10 {
			log.Fatal("BOOTSTRAP_RIDER_PASSWORD must be at least 10 chars when BOOTSTRAP_RIDER_EMAIL is set")
		}
		riderName := envOr("BOOTSTRAP_RIDER_NAME", "Savi Dispatch Rider")
		riderUID := ensureUser(ctx, pool, riderName, riderEmail, os.Getenv("BOOTSTRAP_RIDER_PHONE"), riderPass, "DispatchRider")
		ensureRiderProfile(ctx, pool, riderUID, bizID)
		fmt.Printf("Rider ready: %s (%s)\n", riderEmail, riderUID)
	}

	fmt.Printf("Bootstrap complete:\n- Admin: %s (%s)\n- Owner: %s (%s)\n- Business: %s (%s)\n- Branch: %s (%s)\n",
		adminEmail, adminID, ownerEmail, ownerID, bizName, bizID, branchName, branchID)
}

func envOr(k, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(k)); v != "" {
		return v
	}
	return fallback
}

func ensureRoles(ctx context.Context, pool *pgxpool.Pool) {
	for _, r := range []string{"SuperAdmin", "BusinessOwner", "Staff", "DispatchRider", "Customer"} {
		_, err := pool.Exec(ctx, `INSERT INTO "Role" ("id","name","isSystemRole","createdAt","updatedAt") VALUES (gen_random_uuid(),$1,true,now(),now()) ON CONFLICT ("name") DO NOTHING`, r)
		if err != nil {
			log.Fatalf("role %s: %v", r, err)
		}
	}
}

func ensureUser(ctx context.Context, pool *pgxpool.Pool, name, email, phone, password, userType string) string {
	var id string
	err := pool.QueryRow(ctx, `SELECT "id" FROM "User" WHERE lower("email")=$1 LIMIT 1`, email).Scan(&id)
	if err == nil {
		return id
	}
	hash, err := auth.HashPassword(password)
	if err != nil {
		log.Fatalf("hash password for %s: %v", email, err)
	}
	err = pool.QueryRow(ctx,
		`INSERT INTO "User" ("id","fullName","email","phone","passwordHash","userType","isEmailVerified","isActive","createdAt","updatedAt") VALUES (gen_random_uuid(),$1,$2,NULLIF($3,''),$4,$5::"UserType",true,true,now(),now()) RETURNING "id"`,
		name, email, strings.TrimSpace(phone), hash, userType,
	).Scan(&id)
	if err != nil {
		log.Fatalf("create user %s: %v", email, err)
	}
	return id
}

func ensureBusiness(ctx context.Context, pool *pgxpool.Pool, name, ownerID, supportEmail string) string {
	var id string
	if pool.QueryRow(ctx, `SELECT "id" FROM "Business" WHERE "ownerUserId"=$1 AND "deletedAt" IS NULL LIMIT 1`, ownerID).Scan(&id) == nil {
		return id
	}
	err := pool.QueryRow(ctx,
		`INSERT INTO "Business" ("id","name","ownerUserId","supportEmail","isActive","createdAt","updatedAt") VALUES (gen_random_uuid(),$1,$2,$3,true,now(),now()) RETURNING "id"`,
		name, ownerID, supportEmail,
	).Scan(&id)
	if err != nil {
		log.Fatalf("create business: %v", err)
	}
	return id
}

func ensureBranch(ctx context.Context, pool *pgxpool.Pool, bizID, name, street, city string) string {
	var id string
	if pool.QueryRow(ctx, `SELECT "id" FROM "Branch" WHERE "businessId"=$1 AND "deletedAt" IS NULL LIMIT 1`, bizID).Scan(&id) == nil {
		return id
	}
	var addrID string
	err := pool.QueryRow(ctx,
		`INSERT INTO "Address" ("id","label","line1","city","state","country","createdAt","updatedAt") VALUES (gen_random_uuid(),'Branch',$1,$2,'Lagos','Nigeria',now(),now()) RETURNING "id"`,
		street, city,
	).Scan(&addrID)
	if err != nil {
		log.Fatalf("create branch address: %v", err)
	}
	err = pool.QueryRow(ctx,
		`INSERT INTO "Branch" ("id","businessId","name","addressId","isActive","createdAt","updatedAt") VALUES (gen_random_uuid(),$1,$2,$3,true,now(),now()) RETURNING "id"`,
		bizID, name, addrID,
	).Scan(&id)
	if err != nil {
		log.Fatalf("create branch: %v", err)
	}
	return id
}

func ensureDispatchFee(ctx context.Context, pool *pgxpool.Pool, bizID string) {
	_, err := pool.Exec(ctx,
		`INSERT INTO "DispatchFeeConfig" ("id","businessId","flatFeePerJob","currency","createdAt","updatedAt") VALUES (gen_random_uuid(),$1,1000.00,'NGN',now(),now()) ON CONFLICT ("businessId") DO NOTHING`,
		bizID,
	)
	if err != nil {
		log.Fatalf("dispatch fee config: %v", err)
	}
}

func ensureStarterServices(ctx context.Context, pool *pgxpool.Pool, bizID string) {
	var count int
	_ = pool.QueryRow(ctx, `SELECT count(*) FROM "LaundryService" WHERE "businessId"=$1 AND "deletedAt" IS NULL`, bizID).Scan(&count)
	if count > 0 {
		return
	}
	starters := []struct {
		name, desc, unit string
		price            float64
	}{
		{"Wash & Fold", "Everyday laundry washed, dried, and neatly folded", "PerItem", 1500},
		{"Dry Cleaning", "Suits, dresses, native wear, and delicate fabrics", "PerItem", 2500},
		{"Iron Only", "Crisp steam pressing for shirts and trousers", "PerItem", 1000},
	}
	for _, s := range starters {
		var sid string
		err := pool.QueryRow(ctx,
			`INSERT INTO "LaundryService" ("id","businessId","name","description","isActive","createdAt","updatedAt") VALUES (gen_random_uuid(),$1,$2,$3,true,now(),now()) RETURNING "id"`,
			bizID, s.name, s.desc,
		).Scan(&sid)
		if err != nil {
			log.Fatalf("create service %s: %v", s.name, err)
		}
		_, err = pool.Exec(ctx,
			`INSERT INTO "Pricing" ("id","businessId","laundryServiceId","unit","basePrice","expressSurchargePercent","currency","createdAt","updatedAt") VALUES (gen_random_uuid(),$1,$2,$3,$4,25,'NGN',now(),now())`,
			bizID, sid, s.unit, s.price,
		)
		if err != nil {
			log.Fatalf("create pricing %s: %v", s.name, err)
		}
	}
}

func ensureRiderProfile(ctx context.Context, pool *pgxpool.Pool, userID, bizID string) {
	var exists bool
	_ = pool.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM "DispatchRiderProfile" WHERE "userId"=$1)`, userID).Scan(&exists)
	if exists {
		return
	}
	_, err := pool.Exec(ctx,
		`INSERT INTO "DispatchRiderProfile" ("id","userId","businessId","availability","rating","totalDeliveries","isActive","createdAt","updatedAt") VALUES (gen_random_uuid(),$1,$2,'Online',5.0,0,true,now(),now())`,
		userID, bizID,
	)
	if err != nil {
		log.Fatalf("create rider profile: %v", err)
	}
}
