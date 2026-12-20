
import type { Job } from "../sources/types.js";
import type { CandidateProfile } from "./candidateProfile.js";

import { matchSkills } from "./skillMatcher.js";

export type SkillGapPriority = "high" | "medium";

export interface SkillGap {
  skill: string;
  priority: SkillGapPriority;
  category: "required" | "preferred";
}

export interface SkillGapResult {
  candidateId: string;
  jobId: string;

  matchedSkills: string[];
  missingRequiredSkills: string[];
  missingPreferredSkills: string[];

  skillGaps: SkillGap[];

  totalMissingSkills: number;
}

/**
 * Analyze missing skills and identify learning priorities.
 */
export function analyzeSkillGaps(
  candidate: CandidateProfile,
  job: Job,
): SkillGapResult {
  const skillMatch = matchSkills(candidate, job);

  const skillGaps: SkillGap[] = [
    ...skillMatch.missingRequiredSkills.map((skill) => ({
      skill,
      priority: "high" as const,
      category: "required" as const,
    })),

    ...skillMatch.missingPreferredSkills.map((skill) => ({
      skill,
      priority: "medium" as const,
      category: "preferred" as const,
    })),
  ];

  const missingSkills = [
    ...skillMatch.missingRequiredSkills,
    ...skillMatch.missingPreferredSkills,
  ];

  return {
    candidateId: candidate.id,
    jobId: job.id,

    matchedSkills: [
      ...skillMatch.matchedRequiredSkills,
      ...skillMatch.matchedPreferredSkills,
    ],

    missingRequiredSkills: skillMatch.missingRequiredSkills,
    missingPreferredSkills: skillMatch.missingPreferredSkills,

    skillGaps,

    totalMissingSkills: missingSkills.length,
  };
}
