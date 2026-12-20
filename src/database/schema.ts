
import { db } from "./connection.js";

export function initializeDatabase(): void {
  // 1. Create database tables and indexes.
  db.exec(`
    CREATE TABLE IF NOT EXISTS sources (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      last_scanned_at TEXT,
      last_success_at TEXT,
      consecutive_failures INTEGER NOT NULL DEFAULT 0,
      last_error TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      source_id TEXT NOT NULL,
      source_name TEXT NOT NULL,
      source_job_id TEXT,
      title TEXT NOT NULL,
      company TEXT NOT NULL,
      description TEXT NOT NULL,
      application_url TEXT NOT NULL,
      required_skills TEXT NOT NULL DEFAULT '[]',
      preferred_skills TEXT NOT NULL DEFAULT '[]',
      experience_min_years REAL,
      experience_max_years REAL,
      education_level TEXT NOT NULL,
      country TEXT NOT NULL,
      candidate_location TEXT,
      city TEXT,
      work_mode TEXT NOT NULL,
      employment_type TEXT NOT NULL,
      salary_min REAL,
      salary_max REAL,
      salary_currency TEXT,
      posted_at TEXT,
      deadline TEXT,
      first_discovered_at TEXT NOT NULL,
      last_checked_at TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      raw_data TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (source_id) REFERENCES sources(id)
    );

    CREATE INDEX IF NOT EXISTS idx_jobs_source_id
    ON jobs(source_id);

    CREATE INDEX IF NOT EXISTS idx_jobs_company_title
    ON jobs(company, title);

    CREATE INDEX IF NOT EXISTS idx_jobs_active
    ON jobs(is_active);

    CREATE TABLE IF NOT EXISTS scan_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_id TEXT NOT NULL,
      scanned_at TEXT NOT NULL,
      completed_at TEXT,
      success INTEGER NOT NULL,
      jobs_found INTEGER NOT NULL DEFAULT 0,
      jobs_valid INTEGER NOT NULL DEFAULT 0,
      jobs_invalid INTEGER NOT NULL DEFAULT 0,
      duplicates_found INTEGER NOT NULL DEFAULT 0,
      potential_duplicates_found INTEGER NOT NULL DEFAULT 0,
      error TEXT,
      FOREIGN KEY (source_id) REFERENCES sources(id)
    );

    CREATE INDEX IF NOT EXISTS idx_scan_history_source
    ON scan_history(source_id, scanned_at);

    CREATE TABLE IF NOT EXISTS checkpoints (
      id TEXT PRIMARY KEY,
      workflow_name TEXT NOT NULL,
      status TEXT NOT NULL,
      current_step TEXT,
      state_json TEXT NOT NULL DEFAULT '{}',
      started_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      completed_at TEXT,
      error TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_checkpoints_status
    ON checkpoints(status);

    CREATE UNIQUE INDEX IF NOT EXISTS idx_checkpoints_one_active_per_workflow
    ON checkpoints(workflow_name)
    WHERE status IN ('pending', 'running');

    -- Intelligence: candidate profiles.
    CREATE TABLE IF NOT EXISTS candidate_profiles (
      id TEXT PRIMARY KEY,
      display_name TEXT NOT NULL,
      profile_data TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- Intelligence: latest evaluation for each candidate-job pair.
    CREATE TABLE IF NOT EXISTS job_matches (
      candidate_id TEXT NOT NULL,
      job_id TEXT NOT NULL,
      overall_score INTEGER NOT NULL,
      eligibility_status TEXT NOT NULL,
      match_data TEXT NOT NULL,
      evaluated_at TEXT NOT NULL,
      PRIMARY KEY (candidate_id, job_id),
      FOREIGN KEY (candidate_id)
        REFERENCES candidate_profiles(id) ON DELETE CASCADE,
      FOREIGN KEY (job_id)
        REFERENCES jobs(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_job_matches_candidate_score
    ON job_matches(candidate_id, overall_score DESC);

    CREATE INDEX IF NOT EXISTS idx_job_matches_job
    ON job_matches(job_id);
  `);

  // 2. Safely migrate existing databases.
  const jobColumns = db
    .prepare("PRAGMA table_info(jobs)")
    .all() as { name: string }[];

  const hasCandidateLocation = jobColumns.some(
    (column) => column.name === "candidate_location",
  );

  if (!hasCandidateLocation) {
    db.exec(`
      ALTER TABLE jobs
      ADD COLUMN candidate_location TEXT
    `);
  }
}
