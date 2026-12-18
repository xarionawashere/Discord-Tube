CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$ BEGIN CREATE TYPE user_role AS ENUM ('user', 'moderator', 'admin'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE account_status AS ENUM ('pending', 'active', 'suspended', 'deleted'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE video_status AS ENUM ('draft', 'uploading', 'uploaded', 'processing', 'pending_review', 'published', 'rejected', 'blocked', 'failed'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE video_visibility AS ENUM ('public', 'unlisted', 'private'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE processing_status AS ENUM ('not_started', 'queued', 'processing', 'ready', 'failed'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE moderation_status AS ENUM ('not_required', 'pending', 'approved', 'rejected', 'limited'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email varchar(320),
  email_normalized varchar(320),
  password_hash text,
  display_name varchar(80) NOT NULL,
  role user_role NOT NULL DEFAULT 'user',
  status account_status NOT NULL DEFAULT 'pending',
  email_verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_normalized_unique ON users(email_normalized) WHERE email_normalized IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS users_status_created_idx ON users(status, created_at DESC);

CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  ip_hash text,
  user_agent varchar(500),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_user_live_idx ON sessions(user_id, expires_at DESC) WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS channels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  handle varchar(32) NOT NULL,
  display_name varchar(80) NOT NULL,
  description varchar(2000) NOT NULL DEFAULT '',
  avatar_key text,
  banner_key text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS channels_handle_lower_unique ON channels(lower(handle));
CREATE INDEX IF NOT EXISTS channels_display_name_search_idx ON channels USING gin (to_tsvector('simple', display_name));

CREATE TABLE IF NOT EXISTS categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid REFERENCES categories(id) ON DELETE SET NULL,
  slug varchar(80) NOT NULL UNIQUE,
  name varchar(100) NOT NULL,
  description varchar(500),
  position integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true
);
CREATE INDEX IF NOT EXISTS categories_parent_position_idx ON categories(parent_id, position);

CREATE TABLE IF NOT EXISTS videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id uuid NOT NULL REFERENCES channels(id) ON DELETE RESTRICT,
  slug varchar(160) NOT NULL UNIQUE,
  title varchar(120) NOT NULL,
  description varchar(5000) NOT NULL DEFAULT '',
  status video_status NOT NULL DEFAULT 'draft',
  visibility video_visibility NOT NULL DEFAULT 'private',
  processing_status processing_status NOT NULL DEFAULT 'not_started',
  moderation_status moderation_status NOT NULL DEFAULT 'pending',
  original_asset_key text,
  thumbnail_key text,
  playback_manifest_key text,
  duration_seconds integer CHECK (duration_seconds IS NULL OR duration_seconds >= 0),
  width integer CHECK (width IS NULL OR width > 0),
  height integer CHECK (height IS NULL OR height > 0),
  view_count bigint NOT NULL DEFAULT 0 CHECK (view_count >= 0),
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS videos_public_catalog_idx ON videos(published_at DESC NULLS LAST, created_at DESC)
  WHERE status = 'published' AND processing_status = 'ready' AND visibility = 'public' AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS videos_channel_created_idx ON videos(channel_id, created_at DESC);
CREATE INDEX IF NOT EXISTS videos_status_queue_idx ON videos(status, processing_status, created_at) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS videos_title_search_idx ON videos USING gin (to_tsvector('simple', title));

CREATE TABLE IF NOT EXISTS video_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id uuid NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  asset_kind varchar(40) NOT NULL,
  storage_key text NOT NULL,
  mime_type varchar(120) NOT NULL,
  byte_size bigint NOT NULL CHECK (byte_size >= 0),
  width integer,
  height integer,
  duration_seconds integer,
  checksum_sha256 char(64),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(video_id, asset_kind, storage_key)
);
CREATE INDEX IF NOT EXISTS video_assets_video_idx ON video_assets(video_id);

CREATE TABLE IF NOT EXISTS video_categories (
  video_id uuid NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(video_id, category_id)
);
CREATE INDEX IF NOT EXISTS video_categories_category_idx ON video_categories(category_id, video_id);

CREATE TABLE IF NOT EXISTS tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug varchar(80) NOT NULL UNIQUE,
  name varchar(80) NOT NULL
);
CREATE TABLE IF NOT EXISTS video_tags (
  video_id uuid NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY(video_id, tag_id)
);

CREATE TABLE IF NOT EXISTS playlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title varchar(120) NOT NULL,
  description varchar(1000) NOT NULL DEFAULT '',
  visibility video_visibility NOT NULL DEFAULT 'private',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS playlist_items (
  playlist_id uuid NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
  video_id uuid NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  position integer NOT NULL CHECK (position >= 0),
  added_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(playlist_id, video_id),
  UNIQUE(playlist_id, position)
);

CREATE TABLE IF NOT EXISTS subscriptions (
  subscriber_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  channel_id uuid NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(subscriber_user_id, channel_id)
);
CREATE INDEX IF NOT EXISTS subscriptions_channel_idx ON subscriptions(channel_id, created_at DESC);

CREATE TABLE IF NOT EXISTS video_reactions (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  video_id uuid NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  reaction varchar(20) NOT NULL CHECK (reaction IN ('like', 'dislike')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(user_id, video_id)
);

CREATE TABLE IF NOT EXISTS comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id uuid NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES comments(id) ON DELETE CASCADE,
  body varchar(3000) NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'visible' CHECK (status IN ('visible', 'hidden', 'removed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS comments_video_created_idx ON comments(video_id, created_at DESC) WHERE status = 'visible';

CREATE TABLE IF NOT EXISTS video_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id uuid NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  reporter_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  reason varchar(80) NOT NULL,
  details varchar(2000),
  status varchar(24) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_review', 'actioned', 'dismissed')),
  assigned_to uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
CREATE INDEX IF NOT EXISTS video_reports_open_idx ON video_reports(created_at ASC) WHERE status IN ('open', 'in_review');

CREATE TABLE IF NOT EXISTS moderation_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  moderator_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  video_id uuid REFERENCES videos(id) ON DELETE SET NULL,
  report_id uuid REFERENCES video_reports(id) ON DELETE SET NULL,
  action varchar(80) NOT NULL,
  reason varchar(2000) NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS moderation_actions_video_idx ON moderation_actions(video_id, created_at DESC);

CREATE TABLE IF NOT EXISTS upload_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  video_id uuid REFERENCES videos(id) ON DELETE CASCADE,
  storage_upload_id text,
  storage_key text NOT NULL UNIQUE,
  original_filename varchar(255) NOT NULL,
  declared_mime_type varchar(120),
  expected_bytes bigint NOT NULL CHECK (expected_bytes > 0),
  received_bytes bigint NOT NULL DEFAULT 0 CHECK (received_bytes >= 0),
  status varchar(24) NOT NULL DEFAULT 'created' CHECK (status IN ('created', 'uploading', 'uploaded', 'expired', 'aborted', 'failed')),
  expires_at timestamptz NOT NULL,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS upload_sessions_expiry_idx ON upload_sessions(expires_at) WHERE status IN ('created', 'uploading');

CREATE TABLE IF NOT EXISTS processing_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id uuid NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  queue_job_id varchar(200),
  status varchar(20) NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'processing', 'completed', 'failed')),
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  error_code varchar(100),
  error_message varchar(1000),
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS processing_jobs_queue_idx ON processing_jobs(status, created_at) WHERE status IN ('queued', 'failed');

CREATE TABLE IF NOT EXISTS video_views_daily (
  video_id uuid NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  day date NOT NULL,
  qualified_views bigint NOT NULL DEFAULT 0 CHECK (qualified_views >= 0),
  watch_seconds bigint NOT NULL DEFAULT 0 CHECK (watch_seconds >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(video_id, day)
);

CREATE TABLE IF NOT EXISTS notification_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type varchar(100) NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts integer NOT NULL DEFAULT 10 CHECK (max_attempts > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  available_at timestamptz NOT NULL DEFAULT now(),
  locked_until timestamptz,
  processed_at timestamptz,
  dead_lettered_at timestamptz,
  last_error varchar(1000)
);
CREATE INDEX IF NOT EXISTS notification_outbox_pending_idx ON notification_outbox(available_at, created_at)
  WHERE processed_at IS NULL AND dead_lettered_at IS NULL;

CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  actor_discord_id varchar(32),
  action varchar(120) NOT NULL,
  target_type varchar(80),
  target_id varchar(160),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  request_id varchar(100),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_logs_created_idx ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS audit_logs_action_idx ON audit_logs(action, created_at DESC);

INSERT INTO categories(slug, name, position) VALUES
  ('technology', 'Teknoloji', 10),
  ('gaming', 'Oyun', 20),
  ('music', 'Müzik', 30),
  ('science', 'Bilim', 40),
  ('education', 'Eğitim', 50),
  ('cinematic', 'Sinematik', 60),
  ('design', 'Tasarım', 70),
  ('lifestyle', 'Yaşam', 80)
ON CONFLICT (slug) DO NOTHING;
