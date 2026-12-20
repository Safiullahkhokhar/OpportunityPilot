
import { db } from "./connection.js";
import type { Job } from "../sources/types.js";

// Prepare SQL statements only when repository functions are called.
function getInsertJobStatement() {
  return db.prepare(`
    INSERT INTO jobs (
      id,
      source_id,
      source_name,
      source_job_id,
      title,
      company,
      description,
      application_url,
      required_skills,
      preferred_skills,
      experience_min_years,
      experience_max_years,
      education_level,
      country,
      candidate_location,
      city,
      work_mode,
      employment_type,
      salary_min,
      salary_max,
      salary_currency,
      posted_at,
      deadline,
      first_discovered_at,
      last_checked_at,
      is_active,
      raw_data
    )
    VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
    )
    ON CONFLICT(id) DO UPDATE SET
      source_name = excluded.source_name,
      title = excluded.title,
      company = excluded.company,
      description = excluded.description,
      application_url = excluded.application_url,
      required_skills = excluded.required_skills,
      preferred_skills = excluded.preferred_skills,
      experience_min_years = excluded.experience_min_years,
      experience_max_years = excluded.experience_max_years,
      education_level = excluded.education_level,
      country = excluded.country,
      candidate_location = excluded.candidate_location,
      city = excluded.city,
      work_mode = excluded.work_mode,
      employment_type = excluded.employment_type,
      salary_min = excluded.salary_min,
      salary_max = excluded.salary_max,
      salary_currency = excluded.salary_currency,
      posted_at = excluded.posted_at,
      deadline = excluded.deadline,
      last_checked_at = excluded.last_checked_at,
      is_active = excluded.is_active,
      raw_data = excluded.raw_data,
      updated_at = CURRENT_TIMESTAMP
  `);
}

function getSelectJobByIdStatement() {
  return db.prepare(`
    SELECT * FROM jobs WHERE id = ?
  `);
}

function getSelectAllJobsStatement() {
  return db.prepare(`
    SELECT * FROM jobs ORDER BY first_discovered_at DESC
  `);
}

function serializeJob(job: Job): (string | number | null)[] {
  return [
    job.id,
    job.sourceId,
    job.sourceName,
    job.sourceJobId ?? null,
    job.title,
    job.company,
    job.description,
    job.applicationUrl,
    JSON.stringify(job.requiredSkills),
    JSON.stringify(job.preferredSkills),
    job.experienceMinYears ?? null,
    job.experienceMaxYears ?? null,
    job.educationLevel,
    job.country,
    job.candidateLocation ?? null,
    job.city ?? null,
    job.workMode,
    job.employmentType,
    job.salaryMin ?? null,
    job.salaryMax ?? null,
    job.salaryCurrency ?? null,
    job.postedAt ?? null,
    job.deadline ?? null,
    job.firstDiscoveredAt,
    job.lastCheckedAt,
    job.isActive ? 1 : 0,
    job.rawData ? JSON.stringify(job.rawData) : null,
  ];
}

function deserializeJob(row: Record<string, unknown>): Job {
  return {
    id: String(row.id),
    sourceId: String(row.source_id),
    sourceName: String(row.source_name),
    sourceJobId: row.source_job_id as string | undefined,
    title: String(row.title),
    company: String(row.company),
    description: String(row.description),
    applicationUrl: String(row.application_url),
    requiredSkills: JSON.parse(String(row.required_skills)) as string[],
    preferredSkills: JSON.parse(String(row.preferred_skills)) as string[],
    experienceMinYears: row.experience_min_years as number | undefined,
    experienceMaxYears: row.experience_max_years as number | undefined,
    educationLevel: row.education_level as Job["educationLevel"],
    country: String(row.country),
    candidateLocation: row.candidate_location as string | undefined,
    city: row.city as string | undefined,
    workMode: row.work_mode as Job["workMode"],
    employmentType: row.employment_type as Job["employmentType"],
    salaryMin: row.salary_min as number | undefined,
    salaryMax: row.salary_max as number | undefined,
    salaryCurrency: row.salary_currency as string | undefined,
    postedAt: row.posted_at as string | undefined,
    deadline: row.deadline as string | undefined,
    firstDiscoveredAt: String(row.first_discovered_at),
    lastCheckedAt: String(row.last_checked_at),
    isActive: Number(row.is_active) === 1,
    rawData: row.raw_data
      ? JSON.parse(String(row.raw_data)) as Record<string, unknown>
      : undefined,
  };
}

export function saveJob(job: Job): void {
  getInsertJobStatement().run(...serializeJob(job));
}

export function saveJobs(jobs: Job[]): number {
  if (jobs.length === 0) return 0;

  db.exec("BEGIN IMMEDIATE");

  try {
    const insertJob = getInsertJobStatement();

    for (const job of jobs) {
      insertJob.run(...serializeJob(job));
    }

    db.exec("COMMIT");
    return jobs.length;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function getJobById(id: string): Job | undefined {
  const row = getSelectJobByIdStatement().get(id) as
    | Record<string, unknown>
    | undefined;

  return row ? deserializeJob(row) : undefined;
}

export function getAllJobs(): Job[] {
  const rows = getSelectAllJobsStatement().all() as Record<string, unknown>[];

  return rows.map(deserializeJob);
}
