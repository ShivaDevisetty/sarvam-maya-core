-- Query-backed indexes for the dashboard's scoped lists and recent activity.
CREATE INDEX "activity_logs_userId_createdAt_idx" ON "activity_logs"("userId", "createdAt");
CREATE INDEX "calendar_events_userId_startsAt_idx" ON "calendar_events"("userId", "startsAt");
CREATE INDEX "tasks_userId_completed_updatedAt_idx" ON "tasks"("userId", "completed", "updatedAt");
CREATE INDEX "notes_userId_deletedAt_updatedAt_idx" ON "notes"("userId", "deletedAt", "updatedAt");
CREATE INDEX "files_userId_deletedAt_createdAt_idx" ON "files"("userId", "deletedAt", "createdAt");
CREATE INDEX "identity_records_userId_sortOrder_createdAt_idx" ON "identity_records"("userId", "sortOrder", "createdAt");
CREATE INDEX "subscriptions_userId_nextRenewal_idx" ON "subscriptions"("userId", "nextRenewal");
CREATE INDEX "bills_userId_dueDate_idx" ON "bills"("userId", "dueDate");
CREATE INDEX "life_milestones_userId_sortOrder_idx" ON "life_milestones"("userId", "sortOrder");
