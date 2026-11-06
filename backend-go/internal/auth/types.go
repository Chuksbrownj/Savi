package auth

import "time"

type User struct {
	ID              string `json:"id"`
	FullName        string `json:"fullName,omitempty"`
	Email           string `json:"email,omitempty"`
	Phone           string `json:"phone,omitempty"`
	PasswordHash    string `json:"-"`
	UserType        string `json:"userType"`
	IsEmailVerified bool   `json:"isEmailVerified,omitempty"`
	IsPhoneVerified bool   `json:"isPhoneVerified,omitempty"`
	IsActive        bool   `json:"isActive"`
}
type RefreshRecord struct {
	ID, UserID, TokenHash string
	ExpiresAt             time.Time
	RevokedAt             *time.Time
	ReplacedByID          *string
	User                  User
}

const (
	RoleCustomer      = "Customer"
	RoleBusinessOwner = "BusinessOwner"
	RoleStaff         = "Staff"
	RoleDispatchRider = "DispatchRider"
	RoleAdmin         = "Admin"
)
