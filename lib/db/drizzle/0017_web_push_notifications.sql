CREATE TABLE IF NOT EXISTS push_subscriptions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 session_id uuid NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
 endpoint varchar(2048) NOT NULL,
 p256dh varchar(128) NOT NULL,
 auth varchar(64) NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS push_subscriptions_endpoint_uidx ON push_subscriptions(endpoint);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS push_subscriptions_user_idx ON push_subscriptions(user_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS push_subscriptions_session_idx ON push_subscriptions(session_id);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS push_deliveries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 subscription_id uuid NOT NULL REFERENCES push_subscriptions(id) ON DELETE CASCADE,
 notification_id uuid NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
 state varchar(16) NOT NULL DEFAULT 'sending',
 attempts integer NOT NULL DEFAULT 1 CHECK (attempts BETWEEN 1 AND 3),
 next_attempt_at timestamptz NOT NULL,
 sent_at timestamptz
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS push_deliveries_event_device_uidx ON push_deliveries(subscription_id,notification_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS push_deliveries_retry_idx ON push_deliveries(state,next_attempt_at);
