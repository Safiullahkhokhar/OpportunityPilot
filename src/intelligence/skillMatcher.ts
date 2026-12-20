
import type { Job } from "../sources/types.js";
import type { CandidateProfile } from "./candidateProfile.js";

export interface SkillMatchResult {
  candidateId: string;
  jobId: string;

  matchedRequiredSkills: string[];
  missingRequiredSkills: string[];

  matchedPreferredSkills: string[];
  missingPreferredSkills: string[];

  requiredSkillMatchPercentage: number;
  preferredSkillMatchPercentage: number;
}

/**
 * Normalize skill names for consistent comparison.
 */
function normalizeSkill(skill: string): string {
  return skill.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Calculate the percentage of matched skills.
 */
function calculateMatchPercentage(
  matchedCount: number,
  totalCount: number,
): number {
  if (totalCount === 0) {
    return 0;
  }

  return Math.round((matchedCount / totalCount) * 100);
}

/**
 * Compare candidate skills against job requirements.
 */
export function matchSkills(
  candidate: CandidateProfile,
  job: Job,
): SkillMatchResult {
  const candidateSkillMap = new Map(
    candidate.skills
      .filter((skill) => skill.trim().length > 0)
      .map((skill) => [normalizeSkill(skill), skill]),
  );

  const requiredSkills = [
    ...new Set(
      job.requiredSkills
        .filter((skill) => skill.trim().length > 0)
        .map(normalizeSkill),
    ),
  ];

  const preferredSkills = [
    ...new Set(
      job.preferredSkills
        .filter((skill) => skill.trim().length > 0)
        .map(normalizeSkill),
    ),
  ];

  const matchedRequiredSkills = requiredSkills.filter(
    (skill) => candidateSkillMap.has(skill),
  );

  const missingRequiredSkills = requiredSkills.filter(
    (skill) => !candidateSkillMap.has(skill),
  );

  const matchedPreferredSkills = preferredSkills.filter(
    (skill) => candidateSkillMap.has(skill),
  );

  const missingPreferredSkills = preferredSkills.filter(
    (skill) => !candidateSkillMap.has(skill),
  );

  return {
    candidateId: candidate.id,
    jobId: job.id,

    matchedRequiredSkills,
    missingRequiredSkills,

    matchedPreferredSkills,
    missingPreferredSkills,

    requiredSkillMatchPercentage: calculateMatchPercentage(
      matchedRequiredSkills.length,
      requiredSkills.length,
    ),

    preferredSkillMatchPercentage: calculateMatchPercentage(
      matchedPreferredSkills.length,
      preferredSkills.length,
    ),
  };
}
