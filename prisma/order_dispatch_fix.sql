DO $$ BEGIN
  CREATE TYPE "DeliveryMode" AS ENUM ('RoundTrip', 'PickupOnly', 'DeliveryOnly', 'CustomerArranged');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "pickupDispatchFee" numeric(10,2) NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "returnDispatchFee" numeric(10,2) NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "deliveryMode" "DeliveryMode" NOT NULL DEFAULT 'RoundTrip';
