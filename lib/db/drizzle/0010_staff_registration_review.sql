ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "can_review_school_registrations" boolean DEFAULT false NOT NULL;
