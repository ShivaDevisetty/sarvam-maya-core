-- Per-user icon style (Settings > Appearance > Icons).
ALTER TABLE "users" ADD COLUMN "iconTheme" TEXT NOT NULL DEFAULT 'default';
