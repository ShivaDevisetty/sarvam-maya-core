ALTER TABLE "calendar_events" ADD COLUMN "color" TEXT NOT NULL DEFAULT 'lavender';
ALTER TABLE "calendar_events" ADD COLUMN "icon" TEXT NOT NULL DEFAULT 'calendar';
ALTER TABLE "calendar_events" ADD COLUMN "allDay" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "calendar_events" ADD COLUMN "repeatRule" TEXT NOT NULL DEFAULT 'none';
ALTER TABLE "calendar_events" ADD COLUMN "participants" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "calendar_events" ADD COLUMN "reminderEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "calendar_events" ADD COLUMN "category" TEXT;
ALTER TABLE "calendar_events" ADD COLUMN "source" TEXT NOT NULL DEFAULT 'calendar';