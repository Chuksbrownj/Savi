package auth

import (
	"context"
	"errors"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"time"
)

type Repository struct{ db *pgxpool.Pool }

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db} }

func (r *Repository) CreateCustomer(ctx context.Context, fullName, email, phone, passwordHash string, tokenHash string, expires time.Time) (User, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return User{}, err
	}
	defer tx.Rollback(ctx)
	var u User
	err = tx.QueryRow(ctx, `INSERT INTO "User" ("id","fullName","email","phone","passwordHash","userType","isEmailVerified","isPhoneVerified","isActive","createdAt","updatedAt") VALUES (gen_random_uuid(),$1,$2,NULLIF($3,''),$4,'Customer',false,false,true,NOW(),NOW()) RETURNING "id","fullName",COALESCE("email",''),COALESCE("phone",''),"userType","isActive"`, fullName, email, phone, passwordHash).Scan(&u.ID, &u.FullName, &u.Email, &u.Phone, &u.UserType, &u.IsActive)
	if err != nil {
		return User{}, err
	}
	_, err = tx.Exec(ctx, `INSERT INTO "CustomerProfile" ("id","userId","loyaltyPoints","createdAt","updatedAt") VALUES (gen_random_uuid(),$1,0,NOW(),NOW())`, u.ID)
	if err != nil {
		return User{}, err
	}
	_, err = tx.Exec(ctx, `INSERT INTO "RefreshToken" ("id","userId","tokenHash","expiresAt","createdAt") VALUES (gen_random_uuid(),$1,$2,$3,NOW())`, u.ID, tokenHash, expires)
	if err != nil {
		return User{}, err
	}
	if err = tx.Commit(ctx); err != nil {
		return User{}, err
	}
	return u, nil
}
func scanUser(row pgx.Row) (User, error) {
	var u User
	err := row.Scan(&u.ID, &u.FullName, &u.Email, &u.Phone, &u.PasswordHash, &u.UserType, &u.IsEmailVerified, &u.IsPhoneVerified, &u.IsActive)
	return u, err
}
func (r *Repository) FindByIdentifier(ctx context.Context, identifier string) (User, error) {
	return scanUser(r.db.QueryRow(ctx, `SELECT "id",COALESCE("fullName",''),COALESCE("email",''),COALESCE("phone",''),"passwordHash","userType","isEmailVerified","isPhoneVerified","isActive" FROM "User" WHERE lower("email")=lower($1) OR "phone"=$1 LIMIT 1`, identifier))
}
func (r *Repository) FindByID(ctx context.Context, id string) (User, error) {
	return scanUser(r.db.QueryRow(ctx, `SELECT "id",COALESCE("fullName",''),COALESCE("email",''),COALESCE("phone",''),"passwordHash","userType","isEmailVerified","isPhoneVerified","isActive" FROM "User" WHERE "id"=$1`, id))
}
func (r *Repository) RecordLoginAndRefresh(ctx context.Context, userID, hash string, expires time.Time) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if _, err = tx.Exec(ctx, `UPDATE "User" SET "lastLoginAt"=NOW(),"updatedAt"=NOW() WHERE "id"=$1`, userID); err != nil {
		return err
	}
	if _, err = tx.Exec(ctx, `INSERT INTO "RefreshToken" ("id","userId","tokenHash","expiresAt","createdAt") VALUES (gen_random_uuid(),$1,$2,$3,NOW())`, userID, hash, expires); err != nil {
		return err
	}
	return tx.Commit(ctx)
}
func (r *Repository) Refresh(ctx context.Context, oldHash, newHash string, newExpiry time.Time) (User, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return User{}, err
	}
	defer tx.Rollback(ctx)
	var recID string
	var u User
	err = tx.QueryRow(ctx, `SELECT rt."id",u."id",COALESCE(u."fullName",''),COALESCE(u."email",''),COALESCE(u."phone",''),u."passwordHash",u."userType",u."isEmailVerified",u."isPhoneVerified",u."isActive" FROM "RefreshToken" rt JOIN "User" u ON u."id"=rt."userId" WHERE rt."tokenHash"=$1 AND rt."revokedAt" IS NULL AND rt."expiresAt">NOW() FOR UPDATE`, oldHash).Scan(&recID, &u.ID, &u.FullName, &u.Email, &u.Phone, &u.PasswordHash, &u.UserType, &u.IsEmailVerified, &u.IsPhoneVerified, &u.IsActive)
	if err != nil {
		return User{}, err
	}
	if !u.IsActive {
		return User{}, errors.New("inactive user")
	}
	var nextID string
	err = tx.QueryRow(ctx, `INSERT INTO "RefreshToken" ("id","userId","tokenHash","expiresAt","createdAt") VALUES (gen_random_uuid(),$1,$2,$3,NOW()) RETURNING "id"`, u.ID, newHash, newExpiry).Scan(&nextID)
	if err != nil {
		return User{}, err
	}
	_, err = tx.Exec(ctx, `UPDATE "RefreshToken" SET "revokedAt"=NOW(),"replacedById"=$2 WHERE "id"=$1`, recID, nextID)
	if err != nil {
		return User{}, err
	}
	if err = tx.Commit(ctx); err != nil {
		return User{}, err
	}
	return u, nil
}
func (r *Repository) Revoke(ctx context.Context, hash string) error {
	_, err := r.db.Exec(ctx, `UPDATE "RefreshToken" SET "revokedAt"=COALESCE("revokedAt",NOW()) WHERE "tokenHash"=$1`, hash)
	return err
}
