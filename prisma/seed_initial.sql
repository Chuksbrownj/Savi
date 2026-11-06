-- Seed Business Owner
INSERT INTO "User" ("id", "fullName", "email", "phone", "passwordHash", "userType", "isEmailVerified", "isPhoneVerified", "isActive", "createdAt", "updatedAt")
VALUES ('b0000000-0000-0000-0000-000000000001', 'John Doe (Manager)', 'owner@savi.app', '08000000001', '$argon2id$v=19$m=65536,t=3,p=4$c2FsdHNhbHQ$c2FsdHNhbHQ', 'BusinessOwner', true, true, true, NOW(), NOW())
ON CONFLICT ("id") DO NOTHING;

-- Seed Business
INSERT INTO "Business" ("id", "name", "ownerUserId", "supportEmail", "supportPhone", "isActive", "createdAt", "updatedAt")
VALUES ('b1111111-1111-1111-1111-111111111111', 'Savi Laundry Hub', 'b0000000-0000-0000-0000-000000000001', 'support@savi.app', '08000000001', true, NOW(), NOW())
ON CONFLICT ("id") DO NOTHING;

-- Seed Branch Address
INSERT INTO "Address" ("id", "line1", "city", "state", "country", "createdAt", "updatedAt")
VALUES ('a1111111-1111-1111-1111-111111111111', '123 Allen Avenue', 'Ikeja', 'Lagos', 'Nigeria', NOW(), NOW())
ON CONFLICT ("id") DO NOTHING;

-- Seed Branch
INSERT INTO "Branch" ("id", "businessId", "name", "addressId", "phone", "isActive", "createdAt", "updatedAt")
VALUES ('b2222222-2222-2222-2222-222222222222', 'b1111111-1111-1111-1111-111111111111', 'Ikeja Main Branch', 'a1111111-1111-1111-1111-111111111111', '08000000001', true, NOW(), NOW())
ON CONFLICT ("id") DO NOTHING;

-- Seed Dispatch Rider User
INSERT INTO "User" ("id", "fullName", "email", "phone", "passwordHash", "userType", "isEmailVerified", "isPhoneVerified", "isActive", "createdAt", "updatedAt")
VALUES ('r0000000-0000-0000-0000-000000000001', 'Daniel Okafor', 'rider@savi.app', '08012345679', '$argon2id$v=19$m=65536,t=3,p=4$c2FsdHNhbHQ$c2FsdHNhbHQ', 'DispatchRider', true, true, true, NOW(), NOW())
ON CONFLICT ("id") DO NOTHING;

-- Seed Vehicle
INSERT INTO "Vehicle" ("id", "type", "plateNumber", "createdAt", "updatedAt")
VALUES ('v0000000-0000-0000-0000-000000000001', 'Bike', 'LAG-123-AA', NOW(), NOW())
ON CONFLICT ("id") DO NOTHING;

-- Seed Dispatch Rider Profile
INSERT INTO "DispatchRiderProfile" ("id", "userId", "businessId", "vehicleId", "availability", "isActive", "createdAt", "updatedAt")
VALUES ('r1111111-1111-1111-1111-111111111111', 'r0000000-0000-0000-0000-000000000001', 'b1111111-1111-1111-1111-111111111111', 'v0000000-0000-0000-0000-000000000001', 'Online', true, NOW(), NOW())
ON CONFLICT ("id") DO NOTHING;

-- Seed Laundry Services
INSERT INTO "LaundryService" ("id", "businessId", "name", "description", "isActive", "createdAt", "updatedAt")
VALUES 
  ('s0000000-0000-0000-0000-000000000001', 'b1111111-1111-1111-1111-111111111111', 'Wash & Fold', 'Everyday laundry washed, dried and folded', true, NOW(), NOW()),
  ('s0000000-0000-0000-0000-000000000002', 'b1111111-1111-1111-1111-111111111111', 'Dry Cleaning', 'Suits, dresses and delicate fabrics', true, NOW(), NOW()),
  ('s0000000-0000-0000-0000-000000000003', 'b1111111-1111-1111-1111-111111111111', 'Iron Only', 'Crisp pressing for shirts and native wears', true, NOW(), NOW())
ON CONFLICT ("id") DO NOTHING;

-- Seed Pricing
INSERT INTO "Pricing" ("id", "businessId", "laundryServiceId", "unit", "basePrice", "currency", "createdAt", "updatedAt")
VALUES 
  ('p0000000-0000-0000-0000-000000000001', 'b1111111-1111-1111-1111-111111111111', 's0000000-0000-0000-0000-000000000001', 'PerKg', 1500, 'NGN', NOW(), NOW()),
  ('p0000000-0000-0000-0000-000000000002', 'b1111111-1111-1111-1111-111111111111', 's0000000-0000-0000-0000-000000000002', 'PerItem', 2500, 'NGN', NOW(), NOW()),
  ('p0000000-0000-0000-0000-000000000003', 'b1111111-1111-1111-1111-111111111111', 's0000000-0000-0000-0000-000000000003', 'PerItem', 1000, 'NGN', NOW(), NOW())
ON CONFLICT ("id") DO NOTHING;

-- Seed Customer Address for John Customer
INSERT INTO "Address" ("id", "userId", "line1", "city", "state", "country", "isDefault", "createdAt", "updatedAt")
VALUES ('a2222222-2222-2222-2222-222222222222', 'e31a75e0-5e4c-4aef-9530-3ec9e3f5fb9d', '45 Victoria Island Blvd', 'Victoria Island', 'Lagos', 'Nigeria', true, NOW(), NOW())
ON CONFLICT ("id") DO NOTHING;
