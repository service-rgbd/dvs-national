CREATE TABLE IF NOT EXISTS "school_registrations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "drena_id" uuid NOT NULL REFERENCES "drena"("id") ON DELETE RESTRICT,
  "establishment_id" uuid REFERENCES "establishments"("id") ON DELETE SET NULL,
  "establishment_name" varchar(500) NOT NULL,
  "cycle" varchar(32) NOT NULL,
  "status" varchar(32) DEFAULT 'pending' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "school_registrations_drena_id_idx" ON "school_registrations" ("drena_id");
CREATE INDEX IF NOT EXISTS "school_registrations_status_idx" ON "school_registrations" ("status");
CREATE INDEX IF NOT EXISTS "school_registrations_user_id_idx" ON "school_registrations" ("user_id");
