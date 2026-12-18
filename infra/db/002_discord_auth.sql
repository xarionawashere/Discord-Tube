-- Forward-only migration: Discord-only identity mapping and durable, one-time OAuth state.
BEGIN;

CREATE TABLE IF NOT EXISTS user_identities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider varchar(32) NOT NULL CHECK (provider = 'discord'),
  provider_user_id varchar(32) NOT NULL,
  username varchar(80) NOT NULL,
  global_name varchar(80),
  avatar_hash varchar(128),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_identities_provider_user_unique UNIQUE (provider, provider_user_id),
  CONSTRAINT user_identities_user_provider_unique UNIQUE (user_id, provider)
);

CREATE INDEX IF NOT EXISTS user_identities_user_idx ON user_identities(user_id);

CREATE TABLE IF NOT EXISTS oauth_states (
  state_hash char(64) PRIMARY KEY,
  binding_hash char(64) NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS oauth_states_expiry_idx ON oauth_states(expires_at);

COMMIT;
