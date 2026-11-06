-- Seed second rider
INSERT INTO "User" ("id", "fullName", "firstName", "lastName", "email", "phone", "passwordHash", "userType", "isEmailVerified", "isPhoneVerified", "isActive", "createdAt", "updatedAt")
VALUES ('r0000000-0000-0000-0000-000000000002', 'Tunde Bakare', 'Tunde', 'Bakare', 'tunde@savi.app', '08023456789', (SELECT "passwordHash" FROM "User" WHERE email='john@customer.com'), 'DispatchRider', true, true, true, NOW(), NOW())
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "Vehicle" ("id", "type", "plateNumber", "createdAt", "updatedAt")
VALUES ('v0000000-0000-0000-0000-000000000002', 'Van', 'LAG-456-BB', NOW(), NOW())
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "DispatchRiderProfile" ("id", "userId", "businessId", "vehicleId", "availability", "isActive", "createdAt", "updatedAt")
VALUES ('r2222222-2222-2222-2222-222222222222', 'r0000000-0000-0000-0000-000000000002', 'b1111111-1111-1111-1111-111111111111', 'v0000000-0000-0000-0000-000000000002', 'Online', true, NOW(), NOW())
ON CONFLICT ("id") DO NOTHING;

-- Also ensure Daniel and Tunde are Online
UPDATE "DispatchRiderProfile" SET "availability" = 'Online';
