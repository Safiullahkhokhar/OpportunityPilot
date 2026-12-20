
import type { Job } from "./types.js";

export type DuplicateMatchType =
  | "source_job_id"
  | "application_url"
  | "company_and_title";

export interface DuplicateMatch {
  existingJobId: string;
  duplicateJobId: string;
  matchType: DuplicateMatchType;
  confidence: "high" | "medium";
}

export interface DeduplicationResult {
  uniqueJobs: Job[];
  duplicates: DuplicateMatch[];
  potentialDuplicates: DuplicateMatch[];
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function normalizeUrl(value: string): string {
  try {
    const url = new URL(value);

    url.hash = "";
    url.hostname = url.hostname.toLowerCase();

    // Remove common tracking parameters.
    const trackingParameters = [
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_term",
      "utm_content",
      "ref",
    ];

    for (const parameter of trackingParameters) {
      url.searchParams.delete(parameter);
    }

    url.searchParams.sort();

    return url.toString().replace(/\/$/, "");
  } catch {
    return normalizeText(value);
  }
}

function createMatch(
  existingJob: Job,
  duplicateJob: Job,
  matchType: DuplicateMatchType,
  confidence: "high" | "medium",
): DuplicateMatch {
  return {
    existingJobId: existingJob.id,
    duplicateJobId: duplicateJob.id,
    matchType,
    confidence,
  };
}

function findDuplicate(
  candidate: Job,
  existingJobs: Job[],
): DuplicateMatch | undefined {
  for (const existing of existingJobs) {
    // Rule 1: Same source and source job ID.
    if (
      candidate.sourceId === existing.sourceId &&
      candidate.sourceJobId &&
      candidate.sourceJobId === existing.sourceJobId
    ) {
      return createMatch(
        existing,
        candidate,
        "source_job_id",
        "high",
      );
    }
  }

  // Rule 2: Same normalized application URL.
  const candidateUrl = normalizeUrl(candidate.applicationUrl);

  if (candidateUrl) {
    for (const existing of existingJobs) {
      if (
        candidateUrl === normalizeUrl(existing.applicationUrl)
      ) {
        return createMatch(
          existing,
          candidate,
          "application_url",
          "high",
        );
      }
    }
  }

  // Rule 3: Same normalized company and title.
  const candidateCompany = normalizeText(candidate.company);
  const candidateTitle = normalizeText(candidate.title);

  if (candidateCompany && candidateTitle) {
    for (const existing of existingJobs) {
      if (
        candidateCompany === normalizeText(existing.company) &&
        candidateTitle === normalizeText(existing.title)
      ) {
        return createMatch(
          existing,
          candidate,
          "company_and_title",
          "medium",
        );
      }
    }
  }

  return undefined;
}

export function deduplicateJobs(jobs: Job[]): DeduplicationResult {
  const uniqueJobs: Job[] = [];
  const duplicates: DuplicateMatch[] = [];
  const potentialDuplicates: DuplicateMatch[] = [];

  for (const candidate of jobs) {
    const match = findDuplicate(candidate, uniqueJobs);

    if (!match) {
      uniqueJobs.push(candidate);
      continue;
    }

    if (match.confidence === "high") {
        duplicates.push(match);
    } else {
        potentialDuplicates.push(match);

  // Keep potential duplicates until human review.
    uniqueJobs.push(candidate);
    }
  }

  return {
    uniqueJobs,
    duplicates,
    potentialDuplicates,
  };
}
