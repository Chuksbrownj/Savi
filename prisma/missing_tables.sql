CREATE TABLE IF NOT EXISTS "DispatchFeeConfig" (
    "id" TEXT PRIMARY KEY,
    "businessId" TEXT UNIQUE NOT NULL REFERENCES "Business"("id") ON DELETE CASCADE,
    "flatFeePerJob" DECIMAL(10, 2) NOT NULL DEFAULT 500.00,
    "currency" TEXT NOT NULL DEFAULT 'NGN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "OrderTimeline" (
    "id" TEXT PRIMARY KEY,
    "orderId" TEXT NOT NULL REFERENCES "Order"("id") ON DELETE CASCADE,
    "status" "OrderStatus" NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "OrderStatusHistory" (
    "id" TEXT PRIMARY KEY,
    "orderId" TEXT NOT NULL REFERENCES "Order"("id") ON DELETE CASCADE,
    "fromStatus" "OrderStatus" NOT NULL,
    "toStatus" "OrderStatus" NOT NULL,
    "actorUserId" TEXT REFERENCES "User"("id") ON DELETE SET NULL,
    "actorType" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "PaymentDiscrepancy" (
    "id" TEXT PRIMARY KEY,
    "paymentId" TEXT REFERENCES "Payment"("id") ON DELETE SET NULL,
    "providerReference" TEXT,
    "expectedAmount" DECIMAL(10, 2),
    "actualAmount" DECIMAL(10, 2),
    "status" TEXT NOT NULL DEFAULT 'Unresolved',
    "description" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "Refund" (
    "id" TEXT PRIMARY KEY,
    "paymentId" TEXT NOT NULL REFERENCES "Payment"("id") ON DELETE CASCADE,
    "amount" DECIMAL(10, 2) NOT NULL,
    "reason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'Pending',
    "providerReference" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "NotificationPreference" (
    "id" TEXT PRIMARY KEY,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "type" TEXT NOT NULL,
    "emailEnabled" BOOLEAN NOT NULL DEFAULT true,
    "smsEnabled" BOOLEAN NOT NULL DEFAULT false,
    "inAppEnabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE("userId", "type")
);

-- Insert default fee config for Savi Laundry Hub
INSERT INTO "DispatchFeeConfig" ("id", "businessId", "flatFeePerJob", "currency", "createdAt", "updatedAt")
VALUES ('df000000-0000-0000-0000-000000000001', 'b1111111-1111-1111-1111-111111111111', 500.00, 'NGN', NOW(), NOW())
ON CONFLICT ("businessId") DO NOTHING;
