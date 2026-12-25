ALTER TABLE "activities"
  ADD COLUMN IF NOT EXISTS "submitted_at" timestamp with time zone;
