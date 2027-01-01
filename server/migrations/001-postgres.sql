-- Non-destructive, versioned schema for a dedicated BriefReady PostgreSQL database.
-- Apply via npm run db:migrate using a direct connection before starting the API.
CREATE SCHEMA IF NOT EXISTS briefready;
REVOKE ALL ON SCHEMA briefready FROM PUBLIC;

CREATE TABLE IF NOT EXISTS briefready.schema_meta (
  singleton boolean PRIMARY KEY CHECK (singleton),
  schema_version integer NOT NULL,
  key_check text CHECK (key_check IS NULL OR key_check ~ '^[0-9a-f]{64}$')
);
INSERT INTO briefready.schema_meta(singleton, schema_version) VALUES (true, 1)
ON CONFLICT (singleton) DO NOTHING;

CREATE TABLE IF NOT EXISTS briefready.account_vault (
  account_id text PRIMARY KEY CHECK (account_id ~ '^[0-9a-f]{64}$'),
  wrapped_key bytea NOT NULL CHECK (octet_length(wrapped_key) = 60)
);
CREATE TABLE IF NOT EXISTS briefready.auth_sessions (
  session_id text PRIMARY KEY,
  user_key text NOT NULL,
  expires bigint NOT NULL
);
CREATE INDEX IF NOT EXISTS auth_sessions_expiry ON briefready.auth_sessions(expires);
CREATE TABLE IF NOT EXISTS briefready.ai_usage (
  id uuid PRIMARY KEY,
  identity_key text NOT NULL,
  created_at bigint NOT NULL,
  lease_expires bigint NOT NULL,
  status text NOT NULL CHECK (status IN ('pending', 'succeeded', 'failed')),
  provider_attempts integer NOT NULL DEFAULT 0 CHECK (provider_attempts >= 0),
  provider_succeeded integer NOT NULL DEFAULT 0 CHECK (provider_succeeded >= 0),
  provider_failed integer NOT NULL DEFAULT 0 CHECK (provider_failed >= 0),
  CHECK (provider_attempts = provider_succeeded + provider_failed)
);
CREATE INDEX IF NOT EXISTS ai_usage_identity_time ON briefready.ai_usage(identity_key, created_at);
CREATE INDEX IF NOT EXISTS ai_usage_time ON briefready.ai_usage(created_at);
CREATE INDEX IF NOT EXISTS ai_usage_pending_lease ON briefready.ai_usage(lease_expires) WHERE status='pending';
CREATE TABLE IF NOT EXISTS briefready.guest_ip_usage (
  ip_key text NOT NULL,
  created_at bigint NOT NULL
);
CREATE INDEX IF NOT EXISTS guest_ip_usage_time ON briefready.guest_ip_usage(ip_key, created_at);
CREATE INDEX IF NOT EXISTS guest_ip_usage_expiry ON briefready.guest_ip_usage(created_at);
