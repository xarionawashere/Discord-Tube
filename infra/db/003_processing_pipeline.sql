-- Forward-only indexes for safe upload completion, worker callbacks, and expiry cleanup.
BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS processing_jobs_queue_job_unique
  ON processing_jobs(queue_job_id)
  WHERE queue_job_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS upload_sessions_owner_created_idx
  ON upload_sessions(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS processing_jobs_video_created_idx
  ON processing_jobs(video_id, created_at DESC);

COMMIT;
