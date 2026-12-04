-- CreateIndex
CREATE INDEX "Customer_organizationId_createdAt_idx" ON "Customer"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "Customer_organizationId_lastName_idx" ON "Customer"("organizationId", "lastName");

-- CreateIndex
CREATE INDEX "Booking_organizationId_createdAt_idx" ON "Booking"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "Booking_organizationId_status_idx" ON "Booking"("organizationId", "status");

-- CreateIndex
CREATE INDEX "Booking_organizationId_eventDate_idx" ON "Booking"("organizationId", "eventDate");

-- CreateIndex
CREATE INDEX "BookingItem_organizationId_inventoryItemId_idx" ON "BookingItem"("organizationId", "inventoryItemId");

-- CreateIndex
CREATE INDEX "Payment_organizationId_processedAt_idx" ON "Payment"("organizationId", "processedAt");

-- CreateIndex
CREATE INDEX "Expense_organizationId_incurredAt_idx" ON "Expense"("organizationId", "incurredAt");

-- CreateIndex
CREATE INDEX "Delivery_organizationId_scheduledAt_idx" ON "Delivery"("organizationId", "scheduledAt");

-- CreateIndex
CREATE INDEX "ActivityLog_organizationId_createdAt_idx" ON "ActivityLog"("organizationId", "createdAt");

