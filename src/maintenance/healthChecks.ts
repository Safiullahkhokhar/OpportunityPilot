
import { db } from "../database/connection.js";

import type {
  HealthCheckResult,
  HealthCheckStatus,
} from "./types.js";

function checkDatabaseIntegrity(): HealthCheckResult {
  const result = db
    .prepare("PRAGMA integrity_check")
    .all() as { integrity_check: string }[];

  const isHealthy =
    result.length === 1 &&
    result[0].integrity_check === "ok";

  return {
    name: "database-integrity",
    status: isHealthy ? "healthy" : "critical",
    message: isHealthy
      ? "SQLite database integrity is healthy."
      : "SQLite database integrity check detected a problem.",
    details: { results: result },
  };
}

function checkDatabaseSchema(): HealthCheckResult {
  const requiredTables = [
    "sources",
    "jobs",
    "scan_history",
    "checkpoints",
    "candidate_profiles",
    "job_matches",
  ];

  const requiredIndexes = [
    "idx_jobs_source_id",
    "idx_jobs_company_title",
    "idx_jobs_active",
    "idx_scan_history_source",
    "idx_checkpoints_status",
    "idx_job_matches_candidate_score",
    "idx_job_matches_job",
  ];

  const objects = db
    .prepare(`
      SELECT name, type
      FROM sqlite_master
      WHERE type IN ('table', 'index')
    `)
    .all() as { name: string; type: string }[];

  const existingTables = new Set(
    objects
      .filter((object) => object.type === "table")
      .map((object) => object.name),
  );

  const existingIndexes = new Set(
    objects
      .filter((object) => object.type === "index")
      .map((object) => object.name),
  );

  const missingTables = requiredTables.filter(
    (name) => !existingTables.has(name),
  );

  const missingIndexes = requiredIndexes.filter(
    (name) => !existingIndexes.has(name),
  );

  const healthy =
    missingTables.length === 0 &&
    missingIndexes.length === 0;

  return {
    name: "database-schema",
    status: healthy ? "healthy" : "critical",
    message: healthy
      ? "All required database tables and indexes exist."
      : "Some required database tables or indexes are missing.",
    details: {
      missingTables,
      missingIndexes,
    },
  };
}

function checkSourceHealth(): HealthCheckResult {
  const sources = db
    .prepare(`
      SELECT id, name, enabled, consecutive_failures, last_error
      FROM sources
    `)
    .all() as {
      id: string;
      name: string;
      enabled: number;
      consecutive_failures: number;
      last_error: string | null;
    }[];

  const unhealthySources = sources.filter(
    (source) =>
      source.enabled === 1 &&
      source.consecutive_failures > 0,
  );

  const criticalSources = unhealthySources.filter(
    (source) => source.consecutive_failures >= 3,
  );

  const status: HealthCheckStatus =
    criticalSources.length > 0
      ? "critical"
      : unhealthySources.length > 0
        ? "warning"
        : "healthy";

  return {
    name: "source-health",
    status,
    message:
      unhealthySources.length === 0
        ? "All enabled job sources are healthy."
        : `${unhealthySources.length} enabled source(s) have recorded failures.`,
    details: {
      totalSources: sources.length,
      enabledSources: sources.filter(
        (source) => source.enabled === 1,
      ).length,
      unhealthySources,
    },
  };
}

function checkWorkflowHealth(
  excludeCheckpointId?: string,
): HealthCheckResult {
  const checkpoints = db
    .prepare(`
      SELECT id, workflow_name, status, current_step, updated_at, error
      FROM checkpoints
      WHERE status IN ('pending', 'running', 'failed')
      ORDER BY updated_at ASC
    `)
    .all() as {
      id: string;
      workflow_name: string;
      status: string;
      current_step: string | null;
      updated_at: string;
      error: string | null;
    }[];

   const relevantCheckpoints = excludeCheckpointId
    ? checkpoints.filter(
        (checkpoint) => checkpoint.id !== excludeCheckpointId,
      )
    : checkpoints;

  const unfinished = relevantCheckpoints.filter(
    (checkpoint) =>
      checkpoint.status === "pending" ||
      checkpoint.status === "running",
  );

  const failed = relevantCheckpoints.filter(
    (checkpoint) => checkpoint.status === "failed",
  );

  const status: HealthCheckStatus =
    failed.length > 0
      ? "critical"
      : unfinished.length > 0
        ? "warning"
        : "healthy";

  return {
    name: "workflow-health",
    status,
    message:
      relevantCheckpoints.length === 0
        ? "No unfinished or failed workflows."
        : `${unfinished.length} unfinished and ${failed.length} failed workflow(s) found.`,
    details: {
      unfinished,
      failed,
    },
  };

}

function checkIntelligenceData(): HealthCheckResult {
  const candidateResult = db
    .prepare("SELECT COUNT(*) AS count FROM candidate_profiles")
    .get() as { count: number };

  const jobResult = db
    .prepare("SELECT COUNT(*) AS count FROM jobs")
    .get() as { count: number };

  const matchResult = db
    .prepare("SELECT COUNT(*) AS count FROM job_matches")
    .get() as { count: number };

  return {
    name: "intelligence-data",
    status: "healthy",
    message: "Intelligence data counts retrieved successfully.",
    details: {
      candidates: candidateResult.count,
      jobs: jobResult.count,
      matches: matchResult.count,
    },
  };
}


export function runHealthChecks(
   excludeCheckpointId?: string,
): HealthCheckResult[] {
  const checks: Array<{
    name: string;
    run: () => HealthCheckResult;
  }> = [
    {
      name: "database-integrity",
      run: checkDatabaseIntegrity,
    },
    {
      name: "database-schema",
      run: checkDatabaseSchema,
    },
    {
      name: "source-health",
      run: checkSourceHealth,
    },
    {
      name: "workflow-health",
      run: () => checkWorkflowHealth(excludeCheckpointId),
    },
    {
      name: "intelligence-data",
      run: checkIntelligenceData,
    },
  ];

  return checks.map(({ name, run }) => {
    try {
      return run();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : String(error);

      return {
        name,
        status: "critical",
        message: `Health check failed: ${message}`,
      };
    }
  });
}
