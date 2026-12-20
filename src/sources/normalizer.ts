import { createHash } from "node:crypto";
import type {
  EducationLevel,
  EmploymentType,
  Job,
  WorkMode,
} from "./types.js";

export interface RawJob {
  id?: unknown;
  job_id?: unknown;
  sourceJobId?: unknown;

  title?: unknown;
  job_title?: unknown;

  company?: unknown;
  company_name?: unknown;
  employer?: unknown;

  description?: unknown;
  job_description?: unknown;

  applicationUrl?: unknown;
  application_url?: unknown;
  url?: unknown;

  country?: unknown;
  city?: unknown;
  location?: unknown;
  candidateLocation?: unknown;
  candidate_required_location?: unknown;

  workMode?: unknown;
  work_mode?: unknown;
  employmentType?: unknown;
  employment_type?: unknown;
  job_type?: unknown;

  requiredSkills?: unknown;
  required_skills?: unknown;
  preferredSkills?: unknown;
  preferred_skills?: unknown;

  experienceMinYears?: unknown;
  experience_min_years?: unknown;
  experienceMaxYears?: unknown;
  experience_max_years?: unknown;

  educationLevel?: unknown;
  education_level?: unknown;

  salaryMin?: unknown;
  salary_min?: unknown;
  salaryMax?: unknown;
  salary_max?: unknown;
  salaryCurrency?: unknown;
  salary_currency?: unknown;
  salary?: unknown;

  postedAt?: unknown;
  posted_at?: unknown;
  publication_date?: unknown;
  deadline?: unknown;

  [key: string]: unknown;
}

export interface NormalizerOptions {
  sourceId: string;
  sourceName: string;
}

function getString(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }

  return "";
}

function getOptionalNumber(...values: unknown[]): number | undefined {
  for (const value of values) {
    if (value === null || value === undefined || value === "") {
      continue;
    }

    const parsed = Number(value);

    if (Number.isFinite(parsed) && parsed >= 0) {
      return parsed;
    }
  }

  return undefined;
}

function getSkills(...values: unknown[]): string[] {
  const value = values.find(
    (item) => Array.isArray(item) || typeof item === "string",
  );

  if (Array.isArray(value)) {
    return [
      ...new Set(
        value
          .filter((skill): skill is string => typeof skill === "string")
          .map((skill) => skill.trim())
          .filter(Boolean),
      ),
    ];
  }

  if (typeof value === "string") {
    return [
      ...new Set(
        value
          .split(/[,;]/)
          .map((skill) => skill.trim())
          .filter(Boolean),
      ),
    ];
  }

  return [];
}

function normalizeWorkMode(value: unknown): WorkMode {
  const mode = String(value ?? "").toLowerCase().trim();

  if (/remote|work from home|wfh/.test(mode)) return "remote";
  if (/hybrid/.test(mode)) return "hybrid";
  if (/onsite|on-site|office|on site/.test(mode)) return "onsite";

  return "unknown";
}

function normalizeEmploymentType(value: unknown): EmploymentType {
  const type = String(value ?? "").toLowerCase().trim();

  if (/full.?time/.test(type)) return "full_time";
  if (/part.?time/.test(type)) return "part_time";
  if (/contract|freelance/.test(type)) return "contract";
  if (/intern/.test(type)) return "internship";
  if (/temporary|temp/.test(type)) return "temporary";

  return "unknown";
}

function normalizeEducation(value: unknown): EducationLevel {
  const level = String(value ?? "").toLowerCase().trim();

  if (/high.?school|secondary/.test(level)) return "high_school";
  if (/bachelor|b\.?s\.?|undergraduate/.test(level)) return "bachelor";
  if (/master|m\.?s\.?|postgraduate/.test(level)) return "master";
  if (/phd|doctorate/.test(level)) return "phd";

  if (level) return "other";

  return "unknown";
}

function createJobId(
  sourceId: string,
  sourceJobId: string,
  raw: RawJob,
): string {
  // Prefer the external ID whenever available.
  if (sourceJobId) {
    return `${sourceId}:${sourceJobId}`;
  }

  // Generate a deterministic fingerprint when no external ID exists.
  const identity = [
    getString(raw.title, raw.job_title).toLowerCase(),
    getString(raw.company, raw.company_name, raw.employer).toLowerCase(),
    getString(raw.applicationUrl, raw.application_url, raw.url).toLowerCase(),
    getString(raw.postedAt, raw.posted_at, raw.publication_date),
    getString(raw.country).toLowerCase(),
    getString(raw.city).toLowerCase(),
  ];

  const fingerprint = createHash("sha256")
    .update(JSON.stringify(identity))
    .digest("hex");

  return `${sourceId}:fallback:${fingerprint}`;
}

export function normalizeJob(
  raw: RawJob,
  options: NormalizerOptions,
): Job {
  const now = new Date().toISOString();

  const sourceJobId = getString(
    raw.sourceJobId,
    raw.job_id,
    raw.id,
  );

  const location = getString(raw.location);
  const country = getString(raw.country);

  const candidateLocation = getString(
    raw.candidateLocation,
    raw.candidate_required_location,
  );

  // Keep candidate eligibility locations separate from actual countries.
  // Preserve the previous location-to-country behavior for other sources.
  const normalizedCountry = candidateLocation
    ? country || "Unknown"
    : country || location || "Unknown";

  return {
    id: createJobId(options.sourceId, sourceJobId, raw),

    sourceId: options.sourceId,
    sourceName: options.sourceName,
    sourceJobId: sourceJobId || undefined,

    title: getString(raw.title, raw.job_title),
    company: getString(raw.company, raw.company_name, raw.employer),
    description: getString(raw.description, raw.job_description),

    applicationUrl: getString(
      raw.applicationUrl,
      raw.application_url,
      raw.url,
    ),

    requiredSkills: getSkills(
      raw.requiredSkills,
      raw.required_skills,
    ),

    preferredSkills: getSkills(
      raw.preferredSkills,
      raw.preferred_skills,
    ),

    experienceMinYears: getOptionalNumber(
      raw.experienceMinYears,
      raw.experience_min_years,
    ),

    experienceMaxYears: getOptionalNumber(
      raw.experienceMaxYears,
      raw.experience_max_years,
    ),

    educationLevel: normalizeEducation(
      raw.educationLevel ?? raw.education_level,
    ),

    country: normalizedCountry,
    candidateLocation: candidateLocation || undefined,
    city: getString(raw.city) || undefined,

    workMode: normalizeWorkMode(
      raw.workMode ?? raw.work_mode,
    ),

    employmentType: normalizeEmploymentType(
      raw.employmentType ?? raw.employment_type ?? raw.job_type,
    ),

    salaryMin: getOptionalNumber(raw.salaryMin, raw.salary_min),
    salaryMax: getOptionalNumber(raw.salaryMax, raw.salary_max),

    salaryCurrency: getString(
      raw.salaryCurrency,
      raw.salary_currency,
    ) || undefined,

    postedAt: getString(
      raw.postedAt,
      raw.posted_at,
      raw.publication_date,
    ) || undefined,

    deadline: getString(raw.deadline) || undefined,

    firstDiscoveredAt: now,
    lastCheckedAt: now,

    isActive: true,

    rawData: { ...raw },
  };
}
