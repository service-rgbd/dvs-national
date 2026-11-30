CREATE TABLE IF NOT EXISTS "partner_promotions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "partner_name" varchar(255) NOT NULL,
  "title" varchar(500) NOT NULL,
  "description" text,
  "cta_label" varchar(120) NOT NULL,
  "cta_url" varchar(2048) NOT NULL,
  "image_storage_key" varchar(512) NOT NULL,
  "image_alt" varchar(500) NOT NULL,
  "image_mime_type" varchar(128) NOT NULL,
  "placement" varchar(32) NOT NULL,
  "sort_order" integer DEFAULT 0 NOT NULL,
  "status" varchar(32) DEFAULT 'draft' NOT NULL,
  "starts_at" timestamp with time zone,
  "ends_at" timestamp with time zone,
  "published_at" timestamp with time zone,
  "published_by" uuid,
  "created_by" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "partner_promotions_status_idx" ON "partner_promotions" ("status");
CREATE INDEX IF NOT EXISTS "partner_promotions_placement_idx" ON "partner_promotions" ("placement");
CREATE INDEX IF NOT EXISTS "partner_promotions_starts_at_idx" ON "partner_promotions" ("starts_at");
CREATE INDEX IF NOT EXISTS "partner_promotions_ends_at_idx" ON "partner_promotions" ("ends_at");
