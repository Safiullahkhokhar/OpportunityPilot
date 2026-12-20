
import { db } from "./connection.js";

import type { MatchScoreResult } from "../intelligence/matchScorer.js";
import type { SkillGapResult } from "../intelligence/skillGapAnalyzer.js";

export interface JobMatchRecord {
  candidateId: string;
  jobId: string;
  overallScore: number;
  eligibilityStatus: MatchScoreResult["eligibilityStatus"];
  scoreBreakdown: MatchScoreResult["scoreBreakdown"];
  evaluatedCriteria: string[];
  warnings: string[];
  skillAnalysis: SkillGapResult;
  evaluatedAt: string;
}

function getSaveJobMatchStatement() {
  return db.prepare(`
    INSERT INTO job_matches (
      candidate_id,
      job_id,
      overall_score,
      eligibility_status,
      match_data,
      evaluated_at
    )
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(candidate_id, job_id) DO UPDATE SET
      overall_score = excluded.overall_score,
      eligibility_status = excluded.eligibility_status,
      match_data = excluded.match_data,
      evaluated_at = excluded.evaluated_at
  `);
}

function getSelectMatchByCandidateAndJobStatement() {
  return db.prepare(`
    SELECT * FROM job_matches
    WHERE candidate_id = ? AND job_id = ?
  `);
}

function getSelectMatchesByCandidateStatement() {
  return db.prepare(`
    SELECT * FROM job_matches
    WHERE candidate_id = ?
    ORDER BY overall_score DESC, evaluated_at DESC
  `);
}

function getSelectMatchesByJobStatement() {
  return db.prepare(`
    SELECT * FROM job_matches
    WHERE job_id = ?
    ORDER BY overall_score DESC
  `);
}

function getDeleteMatchStatement() {
  return db.prepare(`
    DELETE FROM job_matches
    WHERE candidate_id = ? AND job_id = ?
  `);
}

function deserializeMatch(
  row: Record<string, unknown>,
): JobMatchRecord {
  const matchData = JSON.parse(
    String(row.match_data),
  ) as Omit<
    JobMatchRecord,
    | "candidateId"
    | "jobId"
    | "overallScore"
    | "eligibilityStatus"
    | "evaluatedAt"
  >;

  return {
    candidateId: String(row.candidate_id),
    jobId: String(row.job_id),
    overallScore: Number(row.overall_score),
    eligibilityStatus:
      row.eligibility_status as JobMatchRecord["eligibilityStatus"],
    scoreBreakdown: matchData.scoreBreakdown,
    evaluatedCriteria: matchData.evaluatedCriteria,
    warnings: matchData.warnings,
    skillAnalysis: matchData.skillAnalysis,
    evaluatedAt: String(row.evaluated_at),
  };
}

export function saveJobMatch(match: JobMatchRecord): void {
  const matchData = {
    scoreBreakdown: match.scoreBreakdown,
    evaluatedCriteria: match.evaluatedCriteria,
    warnings: match.warnings,
    skillAnalysis: match.skillAnalysis,
  };

  getSaveJobMatchStatement().run(
    match.candidateId,
    match.jobId,
    match.overallScore,
    match.eligibilityStatus,
    JSON.stringify(matchData),
    match.evaluatedAt,
  );
}

export function getJobMatch(
  candidateId: string,
  jobId: string,
): JobMatchRecord | undefined {
  const row = getSelectMatchByCandidateAndJobStatement().get(
    candidateId,
    jobId,
  ) as Record<string, unknown> | undefined;

  return row ? deserializeMatch(row) : undefined;
}

export function getJobMatchesByCandidate(
  candidateId: string,
): JobMatchRecord[] {
  const rows = getSelectMatchesByCandidateStatement().all(
    candidateId,
  ) as Record<string, unknown>[];

  return rows.map(deserializeMatch);
}

export function getJobMatchesByJob(
  jobId: string,
): JobMatchRecord[] {
  const rows = getSelectMatchesByJobStatement().all(
    jobId,
  ) as Record<string, unknown>[];

  return rows.map(deserializeMatch);
}

export function deleteJobMatch(
  candidateId: string,
  jobId: string,
): boolean {
  const result = getDeleteMatchStatement().run(
    candidateId,
    jobId,
  );

  return Number(result.changes) > 0;
}
