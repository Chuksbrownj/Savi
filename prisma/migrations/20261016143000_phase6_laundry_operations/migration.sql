-- Phase 6: auditable laundry processing operations
CREATE TABLE "LaundryOperationLog" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "stage" "OrderStatus" NOT NULL,
    "actorUserId" TEXT NOT NULL,
    "notes" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LaundryOperationLog_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "LaundryOperationLog_orderId_createdAt_idx" ON "LaundryOperationLog"("orderId", "createdAt" DESC);
CREATE INDEX "LaundryOperationLog_actorUserId_createdAt_idx" ON "LaundryOperationLog"("actorUserId", "createdAt" DESC);
ALTER TABLE "LaundryOperationLog" ADD CONSTRAINT "LaundryOperationLog_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LaundryOperationLog" ADD CONSTRAINT "LaundryOperationLog_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
