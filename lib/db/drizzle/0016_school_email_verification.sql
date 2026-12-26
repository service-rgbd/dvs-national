ALTER TABLE school_registrations ADD COLUMN IF NOT EXISTS email_verified_at timestamptz;
--> statement-breakpoint
ALTER TABLE school_registrations ADD COLUMN IF NOT EXISTS expires_at timestamptz;
--> statement-breakpoint
ALTER TABLE school_registrations ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;
--> statement-breakpoint
ALTER TABLE school_registrations ADD COLUMN IF NOT EXISTS reviewed_by uuid REFERENCES users(id) ON DELETE SET NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS school_email_challenges (
 email varchar(255) PRIMARY KEY,
 digest varchar(64) NOT NULL,
 nonce varchar(64) NOT NULL,
 expires_at timestamptz NOT NULL,
 last_sent_at timestamptz NOT NULL,
 window_started_at timestamptz NOT NULL,
 send_count integer NOT NULL DEFAULT 0 CHECK (send_count >= 0 AND send_count <= 5),
 attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0 AND attempts <= 5),
 consumed_at timestamptz
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS school_registrations_expiry_idx ON school_registrations(status, expires_at);
