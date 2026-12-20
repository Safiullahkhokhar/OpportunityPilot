
import type { Job } from "./types.js";

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

const REQUIRED_FIELDS: (keyof Job)[] = [
  "id",
  "sourceId",
  "sourceName",
  "title",
  "company",
  "description",
  "applicationUrl",
  "country",
];

export function validateJob(job: Job): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // 1. Check required fields
  for (const field of REQUIRED_FIELDS) {
    const value = job[field];

    if (typeof value !== "string" || !value.trim()) {
      errors.push(`Missing or invalid required field: ${String(field)}`);
    }
  }

  // 2. Validate application URL
  if (job.applicationUrl) {
    try {
      const url = new URL(job.applicationUrl);

      if (!["http:", "https:"].includes(url.protocol)) {
        errors.push("Application URL must use HTTP or HTTPS.");
      }
    } catch {
      errors.push("Application URL is not a valid URL.");
    }
  }

  // 3. Validate experience range
  if (
    job.experienceMinYears !== undefined &&
    job.experienceMaxYears !== undefined &&
    job.experienceMinYears > job.experienceMaxYears
  ) {
    errors.push("Minimum experience cannot exceed maximum experience.");
  }

  // 4. Validate salary range
  if (
    job.salaryMin !== undefined &&
    job.salaryMax !== undefined &&
    job.salaryMin > job.salaryMax
  ) {
    errors.push("Minimum salary cannot exceed maximum salary.");
  }

  // 5. Validate numeric values
  const numericFields = [
    job.experienceMinYears,
    job.experienceMaxYears,
    job.salaryMin,
    job.salaryMax,
  ];

  for (const value of numericFields) {
    if (value !== undefined && (!Number.isFinite(value) || value < 0)) {
      errors.push("Numeric values must be finite and non-negative.");
      break;
    }
  }

  // 6. Check optional information
  if (!job.city) {
    warnings.push("City information is missing.");
  }

  if (job.workMode === "unknown") {
    warnings.push("Work mode is unknown.");
  }

  if (job.employmentType === "unknown") {
    warnings.push("Employment type is unknown.");
  }

  if (job.requiredSkills.length === 0) {
    warnings.push("Required skills are not provided.");
  }

  if (!job.deadline) {
    warnings.push("Application deadline is not provided.");
  }

  if (!job.postedAt) {
    warnings.push("Posting date is not provided.");
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}
