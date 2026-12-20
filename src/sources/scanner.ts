
import type { Job } from "./types.js";
import type { RawJob } from "./normalizer.js";

import { normalizeJob } from "./normalizer.js";
import { validateJob } from "./validator.js";
import { deduplicateJobs } from "./deduplicator.js";
import type { JobSourceConnector } from "./mockSource.js";

export interface ScannerResult {
  sourceId: string;
  scannedAt: string;
  jobsFetched: number;
  jobsValid: number;
  jobsInvalid: number;
  duplicatesFound: number;
  potentialDuplicatesFound: number;
  jobs: Job[];
  invalidJobs: {
    rawJob: RawJob;
    errors: string[];
  }[];
}

export async function scanSource(
  connector: JobSourceConnector,
): Promise<ScannerResult> {
  const scannedAt = new Date().toISOString();

  const rawJobs = await connector.fetchJobs();

  const normalizedJobs = rawJobs.map((rawJob) =>
    normalizeJob(rawJob, {
      sourceId: connector.source.id,
      sourceName: connector.source.name,
    }),
  );

  const validJobs: Job[] = [];
  const invalidJobs: ScannerResult["invalidJobs"] = [];

  normalizedJobs.forEach((job, index) => {
    const validation = validateJob(job);

    if (validation.isValid) {
      validJobs.push(job);
    } else {
      invalidJobs.push({
        rawJob: rawJobs[index],
        errors: validation.errors,
      });
    }
  });

  const deduplication = deduplicateJobs(validJobs);

  return {
    sourceId: connector.source.id,
    scannedAt,
    jobsFetched: rawJobs.length,
    jobsValid: validJobs.length,
    jobsInvalid: invalidJobs.length,
    duplicatesFound: deduplication.duplicates.length,
    potentialDuplicatesFound: deduplication.potentialDuplicates.length,
    jobs: deduplication.uniqueJobs,
    invalidJobs,
  };
}
