
import type { Job, EducationLevel } from "../sources/types.js";
import type { CandidateProfile } from "./candidateProfile.js";

export type EligibilityStatus =
  | "eligible"
  | "ineligible"
  | "review";

export interface EligibilityResult {
  candidateId: string;
  jobId: string;
  status: EligibilityStatus;
  reasons: string[];
  warnings: string[];
}

const EDUCATION_RANK: Record<EducationLevel, number> = {
  high_school: 1,
  other: 0,
  unknown: 0,
  bachelor: 2,
  master: 3,
  phd: 4,
};

function normalizeText(value: string): string {
  return value.trim().toLowerCase();
}

function matchesCountry(
  jobLocation: string,
  candidateCountries: string[],
): boolean {
  const normalizedLocation = normalizeText(jobLocation);

  const worldwideTerms = [
    "worldwide",
    "anywhere",
    "all countries",
    "global",
  ];

  if (
    worldwideTerms.some((term) =>
      normalizedLocation.includes(term),
    )
  ) {
    return true;
  }

  const allowedLocations = normalizedLocation
    .split(/[,;|]/)
    .map(normalizeText)
    .filter(Boolean);

  return candidateCountries.some((country) => {
    const normalizedCountry = normalizeText(country);

    return (
      allowedLocations.includes(normalizedCountry) ||
      allowedLocations.some((location) =>
        location.includes(normalizedCountry),
      )
    );
  });
}

/**
 * Checks whether a candidate meets the known mandatory
 * requirements of a job.
 */
export function checkEligibility(
  candidate: CandidateProfile,
  job: Job,
): EligibilityResult {
  const reasons: string[] = [];
  const warnings: string[] = [];

  // 1. Check minimum experience.
  if (job.experienceMinYears !== undefined) {
    if (candidate.yearsOfExperience < job.experienceMinYears) {
      reasons.push(
        `Job requires at least ${job.experienceMinYears} years of experience, but candidate has ${candidate.yearsOfExperience}.`,
      );
    }
  }

  // 2. Check education requirements.
  if (
    job.educationLevel === "unknown" ||
    candidate.education.highestLevel === "unknown"
  ) {
    warnings.push(
      "Education requirements or candidate education information are incomplete.",
    );
  } else {
    const requiredEducation =
      EDUCATION_RANK[job.educationLevel];

    const candidateEducation =
      EDUCATION_RANK[candidate.education.highestLevel];

    if (
      requiredEducation > 0 &&
      candidateEducation > 0 &&
      candidateEducation < requiredEducation
    ) {
      reasons.push(
        `Job requires ${job.educationLevel} education, but candidate has ${candidate.education.highestLevel}.`,
      );
    } else if (
      requiredEducation === 0 ||
      candidateEducation === 0
    ) {
      warnings.push(
        "Education levels cannot be compared reliably.",
      );
    }
  }

  // 3. Check geographical eligibility.
  const candidateCountries = [
    candidate.location.currentCountry,
    ...candidate.location.eligibleCountries,
  ].filter(Boolean);

  const jobLocation =
    job.candidateLocation?.trim() || job.country.trim();

  if (
    !jobLocation ||
    normalizeText(jobLocation) === "unknown"
  ) {
    warnings.push(
      "Job location or candidate eligibility location is unknown.",
    );
  } else if (
    !matchesCountry(jobLocation, candidateCountries)
  ) {
    if (candidate.location.willingToRelocate) {
      warnings.push(
        `Job location is ${jobLocation}. Relocation or work authorization needs verification.`,
      );
    } else {
      reasons.push(
        `Candidate's current and eligible countries do not match the job's location requirements: ${jobLocation}.`,
      );
    }
  }

  // 4. Check preferred work mode.
  if (candidate.preferredWorkModes.length > 0) {
    if (job.workMode === "unknown") {
      warnings.push(
        "Job work mode is not specified.",
      );
    } else if (
      !candidate.preferredWorkModes.includes(job.workMode)
    ) {
      reasons.push(
        `Job work mode (${job.workMode}) does not match candidate preferences.`,
      );
    }
  }

  // 5. Check preferred employment type.
  if (candidate.preferredEmploymentTypes.length > 0) {
    if (job.employmentType === "unknown") {
      warnings.push(
        "Job employment type is not specified.",
      );
    } else if (
      !candidate.preferredEmploymentTypes.includes(
        job.employmentType,
      )
    ) {
      reasons.push(
        `Job employment type (${job.employmentType}) does not match candidate preferences.`,
      );
    }
  }

  // 6. Determine final eligibility status.
  let status: EligibilityStatus;

  if (reasons.length > 0) {
    status = "ineligible";
  } else if (warnings.length > 0) {
    status = "review";
  } else {
    status = "eligible";
  }

  return {
    candidateId: candidate.id,
    jobId: job.id,
    status,
    reasons,
    warnings,
  };
}
