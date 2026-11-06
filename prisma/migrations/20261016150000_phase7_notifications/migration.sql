ALTER TABLE "Notification" ADD COLUMN "category" TEXT NOT NULL DEFAULT 'System';
CREATE INDEX "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt" DESC);
CREATE INDEX "Notification_userId_isRead_idx" ON "Notification"("userId", "isRead");
