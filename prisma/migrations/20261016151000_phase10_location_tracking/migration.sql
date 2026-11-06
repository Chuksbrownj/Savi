CREATE TABLE "RiderLocationPing" (
  "id" TEXT NOT NULL,
  "riderId" TEXT NOT NULL,
  "dispatchTaskId" TEXT,
  "lat" DOUBLE PRECISION NOT NULL,
  "lng" DOUBLE PRECISION NOT NULL,
  "accuracyMeters" DOUBLE PRECISION,
  "heading" DOUBLE PRECISION,
  "speedMps" DOUBLE PRECISION,
  "capturedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RiderLocationPing_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "RiderLocationPing" ADD CONSTRAINT "RiderLocationPing_riderId_fkey" FOREIGN KEY ("riderId") REFERENCES "DispatchRiderProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RiderLocationPing" ADD CONSTRAINT "RiderLocationPing_dispatchTaskId_fkey" FOREIGN KEY ("dispatchTaskId") REFERENCES "DispatchTask"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "RiderLocationPing_riderId_capturedAt_idx" ON "RiderLocationPing"("riderId", "capturedAt");
CREATE INDEX "RiderLocationPing_dispatchTaskId_capturedAt_idx" ON "RiderLocationPing"("dispatchTaskId", "capturedAt");
