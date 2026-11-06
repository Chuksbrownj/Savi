-- Phase 4: provider-agnostic payment engine with Flutterwave adapter
CREATE TYPE "PaymentProviderType" AS ENUM ('Flutterwave','Paystack','Stripe','Custom');
CREATE TYPE "PaymentProviderEnvironment" AS ENUM ('Test','Live');

CREATE TABLE "PaymentProvider" (
  "id" TEXT NOT NULL, "name" TEXT NOT NULL, "type" "PaymentProviderType" NOT NULL,
  "environment" "PaymentProviderEnvironment" NOT NULL DEFAULT 'Test', "encryptedConfig" TEXT NOT NULL,
  "supportedCurrencies" TEXT[] DEFAULT ARRAY['NGN']::TEXT[], "isEnabled" BOOLEAN NOT NULL DEFAULT false,
  "isDefault" BOOLEAN NOT NULL DEFAULT false, "createdByUserId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PaymentProvider_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PaymentProvider_isEnabled_isDefault_idx" ON "PaymentProvider"("isEnabled","isDefault");
ALTER TABLE "PaymentProvider" ADD CONSTRAINT "PaymentProvider_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "PaymentWebhookEvent" (
  "id" TEXT NOT NULL, "provider" TEXT NOT NULL, "eventKey" TEXT NOT NULL, "providerTransactionId" TEXT,
  "eventType" TEXT NOT NULL, "status" TEXT, "payload" JSONB NOT NULL, "processedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "PaymentWebhookEvent_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PaymentWebhookEvent_eventKey_key" ON "PaymentWebhookEvent"("eventKey");

ALTER TABLE "Payment" ADD COLUMN "providerConfigId" TEXT, ADD COLUMN "providerTransactionId" TEXT;
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_providerConfigId_fkey" FOREIGN KEY ("providerConfigId") REFERENCES "PaymentProvider"("id") ON DELETE SET NULL ON UPDATE CASCADE;
