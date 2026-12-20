
import type { JobSource } from "../sources/types.js";
import type { ScannerResult } from "../sources/scanner.js";

import { scanSource } from "../sources/scanner.js";
import {
  registerSource,
  getSourceById,
  recordSourceScan,
} from "./sourceRepository.js";
import { saveJobs } from "./jobRepository.js";
import { recordScanHistory } from "./scanHistoryRepository.js";

export interface PersistedScanResult {
  sourceId: string;
  status: "success" | "failed" | "skipped";
  jobsSaved: number;
  scanResult?: ScannerResult;
  error?: string;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function scanAndPersistSource(
  connector: {
    source: JobSource;
    fetchJobs: () => Promise<import("../sources/normalizer.js").RawJob[]>;
  },
): Promise<PersistedScanResult> {
  const sourceId = connector.source.id;

  let scanResult: ScannerResult | undefined;

  try {
    // Register the source if it does not already exist.
    registerSource(connector.source);

    // Always respect the enabled status stored in the database.
    const source = getSourceById(sourceId);

    if (!source || !source.enabled) {
      return {
        sourceId,
        status: "skipped",
        jobsSaved: 0,
        error: "Source is disabled or unavailable.",
      };
    }

    // Discover, normalize, validate, and deduplicate jobs.
    scanResult = await scanSource(connector);

    // Persist valid, deduplicated jobs.
    saveJobs(scanResult.jobs);

    // Update source health information.
    recordSourceScan(sourceId, true);

    // Record scan metrics.
    recordScanHistory({
      sourceId,
      scannedAt: scanResult.scannedAt,
      completedAt: new Date().toISOString(),
      success: true,
      jobsFound: scanResult.jobsFetched,
      jobsValid: scanResult.jobsValid,
      jobsInvalid: scanResult.jobsInvalid,
      duplicatesFound: scanResult.duplicatesFound,
      potentialDuplicatesFound: scanResult.potentialDuplicatesFound,
    });

    return {
      sourceId,
      status: "success",
      jobsSaved: scanResult.jobs.length,
      scanResult,
    };
  } catch (error) {
    const errorMessage = getErrorMessage(error);
    const completedAt = new Date().toISOString();

    // Best-effort recording of a failed scan.
    try {
      recordSourceScan(sourceId, false, errorMessage);

      recordScanHistory({
        sourceId,
        scannedAt: scanResult?.scannedAt ?? completedAt,
        completedAt,
        success: false,
        jobsFound: scanResult?.jobsFetched ?? 0,
        jobsValid: scanResult?.jobsValid ?? 0,
        jobsInvalid: scanResult?.jobsInvalid ?? 0,
        duplicatesFound: scanResult?.duplicatesFound ?? 0,
        potentialDuplicatesFound:
          scanResult?.potentialDuplicatesFound ?? 0,
        error: errorMessage,
      });
    } catch {
      // Preserve the original scan or persistence error.
    }

    return {
      sourceId,
      status: "failed",
      jobsSaved: 0,
      scanResult,
      error: errorMessage,
    };
  }
}
