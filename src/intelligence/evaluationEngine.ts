
import {
  getCandidateProfileById,
} from "../database/candidateProfileRepository.js";

import {
  getJobById,
} from "../database/jobRepository.js";

import {
  saveJobMatch,
} from "../database/jobMatchRepository.js";

import {
  calculateMatchScore,
} from "./matchScorer.js";

import {
  analyzeSkillGaps,
} from "./skillGapAnalyzer.js";

import type {
  JobMatchRecord,
} from "../database/jobMatchRepository.js";

export type EvaluationResult =
  | {
      status: "evaluated";
      match: JobMatchRecord;
    }
  | {
      status: "not_found";
      entity: "candidate" | "job";
    };

/**
 * Evaluate a job against a candidate profile.
 *
 * 1. Load candidate profile.
 * 2. Load job.
 * 3. Calculate match score.
 * 4. Analyze skill gaps.
 * 5. Persist evaluation.
 * 6. Return evaluation result.
 */
export function evaluateJobForCandidate(
  candidateId: string,
  jobId: string,
): EvaluationResult {
  // Step 1: Load candidate profile.
  const candidate = getCandidateProfileById(candidateId);

  if (!candidate) {
    return {
      status: "not_found",
      entity: "candidate",
    };
  }

  // Step 2: Load job.
  const job = getJobById(jobId);

  if (!job) {
    return {
      status: "not_found",
      entity: "job",
    };
  }

  // Step 3: Calculate compatibility score.
  const score = calculateMatchScore(candidate, job);

  // Step 4: Analyze skill gaps.
  const skillAnalysis = analyzeSkillGaps(candidate, job);

  // Step 5: Build the evaluation record.
  const match: JobMatchRecord = {
    candidateId: candidate.id,
    jobId: job.id,
    overallScore: score.overallScore,
    eligibilityStatus: score.eligibilityStatus,
    scoreBreakdown: score.scoreBreakdown,
    evaluatedCriteria: score.evaluatedCriteria,
    warnings: score.warnings,
    skillAnalysis,
    evaluatedAt: new Date().toISOString(),
  };

  // Step 6: Save evaluation.
  saveJobMatch(match);

  // Step 7: Return evaluation.
  return {
    status: "evaluated",
    match,
  };
}
