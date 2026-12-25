-- Opt-in only: no automatic backfill, no legacy implicit visibility.
CREATE TABLE "activity_publications" (
  "activity_id" uuid PRIMARY KEY REFERENCES "activities"("id") ON DELETE CASCADE,
  "request_id" uuid REFERENCES "requests"("id") ON DELETE SET NULL,
  "published_at" timestamp with time zone,
  "changed_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX "activity_publications_request_id_idx" ON "activity_publications"("request_id");
