import type { JobSourceConnector } from "./mockSource.js";
import type { PersistedScanResult } from "../database/persistedScanner.js";

import { scanAndPersistSource } from "../database/persistedScanner.js";

export interface CoordinatorResult {
  startedAt: string;
  completedAt: string;
  totalSources: number;
  successfulSources: number;
  failedSources: number;
  skippedSources: number;
  totalJobsSaved: number;
  results: PersistedScanResult[];
}

export interface CoordinatorOptions {
  completedSourceIds?: string[];
  onSourceComplete?: (result: PersistedScanResult) => void;
}

export async function coordinateSourceScans(
  connectors: JobSourceConnector[],
  options: CoordinatorOptions = {},
): Promise<CoordinatorResult> {
  const startedAt = new Date().toISOString();

  const sourceIds = connectors.map(
    (connector) => connector.source.id,
  );

  if (new Set(sourceIds).size !== sourceIds.length) {
    throw new Error("Duplicate source IDs are not allowed.");
  }

  const completedSourceIds = new Set(
    options.completedSourceIds ?? [],
  );

  const remainingConnectors = connectors.filter(
    (connector) => !completedSourceIds.has(connector.source.id),
  );

  const settledResults = await Promise.allSettled(
    remainingConnectors.map(async (connector) => {
      const result = await scanAndPersistSource(connector);

      options.onSourceComplete?.(result);

      return result;
    }),
  );

  const results: PersistedScanResult[] = settledResults.map(
    (result, index) => {
      if (result.status === "fulfilled") {
        return result.value;
      }

      return {
        sourceId: remainingConnectors[index].source.id,
        status: "failed",
        jobsSaved: 0,
        error:
          result.reason instanceof Error
            ? result.reason.message
            : String(result.reason),
      };
    },
  );

  return {
    startedAt,
    completedAt: new Date().toISOString(),
    totalSources: results.length,
    successfulSources: results.filter(
      (result) => result.status === "success",
    ).length,
    failedSources: results.filter(
      (result) => result.status === "failed",
    ).length,
    skippedSources: results.filter(
      (result) => result.status === "skipped",
    ).length,
    totalJobsSaved: results.reduce(
      (total, result) => total + result.jobsSaved,
      0,
    ),
    results,
  };
}
