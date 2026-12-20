
import type { Job, EducationLevel } from "../sources/types.js";
import type { CandidateProfile } from "./candidateProfile.js";

import { checkEligibility } from "./eligibility.js";
import { matchSkills } from "./skillMatcher.js";

export interface MatchScoreBreakdown {
  requiredSkills: number;
  preferredSkills: number;
  experience: number;
  education: number;
}

export interface MatchScoreResult {
  candidateId: string;
  jobId: string;

  overallScore: number;
  scoreBreakdown: MatchScoreBreakdown;

  eligibilityStatus: "eligible" | "ineligible" | "review";

  evaluatedCriteria: string[];
  warnings: string[];
}

const SCORE_WEIGHTS = {
  requiredSkills: 60,
  preferredSkills: 15,
  experience: 15,
  education: 10,
} as const;

const EDUCATION_RANK: Record<EducationLevel, number> = {
  high_school: 1,
  other: 0,
  unknown: 0,
  bachelor: 2,
  master: 3,
  phd: 4,
};

/**
 * Calculate education compatibility.
 */
function calculateEducationScore(
  candidateEducation: EducationLevel,
  requiredEducation: EducationLevel,
): number | undefined {
  if (
    candidateEducation === "unknown" ||
    requiredEducation === "unknown" ||
    candidateEducation === "other" ||
    requiredEducation === "other"
  ) {
    return undefined;
  }

  const candidateRank = EDUCATION_RANK[candidateEducation];
  const requiredRank = EDUCATION_RANK[requiredEducation];

  if (requiredRank === 0 || candidateRank === 0) {
    return undefined;
  }

  return candidateRank >= requiredRank ? 100 : 0;
}

/**
 * Calculate experience compatibility.
 */
function calculateExperienceScore(
  candidateExperience: number,
  minimumExperience?: number,
): number | undefined {
  if (minimumExperience === undefined) {
    return undefined;
  }

  if (minimumExperience <= 0) {
    return 100;
  }

  return Math.min(
    100,
    Math.round(
      (candidateExperience / minimumExperience) * 100,
    ),
  );
}

/**
 * Calculate an explainable job match score.
 *
 * Only criteria with available information contribute
 * to the final score.
 */
export function calculateMatchScore(
  candidate: CandidateProfile,
  job: Job,
): MatchScoreResult {
  const eligibility = checkEligibility(candidate, job);
  const skills = matchSkills(candidate, job);

  const scoreBreakdown: MatchScoreBreakdown = {
    requiredSkills: 0,
    preferredSkills: 0,
    experience: 0,
    education: 0,
  };

  const evaluatedCriteria: string[] = [];
  const warnings = [...eligibility.warnings];

  let weightedScore = 0;
  let availableWeight = 0;

  // 1. Required skills: 60% weight.
  if (job.requiredSkills.length > 0) {
    const score = skills.requiredSkillMatchPercentage;

    scoreBreakdown.requiredSkills = score;
    weightedScore += score * SCORE_WEIGHTS.requiredSkills;
    availableWeight += SCORE_WEIGHTS.requiredSkills;

    evaluatedCriteria.push("requiredSkills");
  } else {
    warnings.push("No required skills were provided by the job.");
  }

  // 2. Preferred skills: 15% weight.
  if (job.preferredSkills.length > 0) {
    const score = skills.preferredSkillMatchPercentage;

    scoreBreakdown.preferredSkills = score;
    weightedScore += score * SCORE_WEIGHTS.preferredSkills;
    availableWeight += SCORE_WEIGHTS.preferredSkills;

    evaluatedCriteria.push("preferredSkills");
  }

  // 3. Experience: 15% weight.
  const experienceScore = calculateExperienceScore(
    candidate.yearsOfExperience,
    job.experienceMinYears,
  );

  if (experienceScore !== undefined) {
    scoreBreakdown.experience = experienceScore;

    weightedScore +=
      experienceScore * SCORE_WEIGHTS.experience;

    availableWeight += SCORE_WEIGHTS.experience;

    evaluatedCriteria.push("experience");
  } else {
    warnings.push("Job minimum experience requirement is unknown.");
  }

  // 4. Education: 10% weight.
  const educationScore = calculateEducationScore(
    candidate.education.highestLevel,
    job.educationLevel,
  );

  if (educationScore !== undefined) {
    scoreBreakdown.education = educationScore;

    weightedScore +=
      educationScore * SCORE_WEIGHTS.education;

    availableWeight += SCORE_WEIGHTS.education;

    evaluatedCriteria.push("education");
  } else {
    warnings.push("Education compatibility could not be evaluated.");
  }

  // Normalize against the weights of available criteria.
  const overallScore =
    availableWeight === 0
      ? 0
      : Math.round(weightedScore / availableWeight);

  if (availableWeight === 0) {
    warnings.push(
      "Insufficient job information to calculate a reliable match score.",
    );
  }

  return {
    candidateId: candidate.id,
    jobId: job.id,
    overallScore,
    scoreBreakdown,
    eligibilityStatus: eligibility.status,
    evaluatedCriteria,
    warnings,
  };
}
