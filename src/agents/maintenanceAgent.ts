
import { randomUUID } from "node:crypto";
import { defineHarness } from "@future-agi/omega-sdk";

import {
  createCheckpoint,
  updateCheckpoint,
  getCheckpointById,
} from "../database/checkpointRepository.js";

import { runHealthChecks } from "../maintenance/healthChecks.js";
import { runDeveloperHealthChecks } from "../maintenance/developerHealthChecks.js";

import type {
  HealthCheckStatus,
  MaintenanceReport,
} from "../maintenance/types.js";

type OmegaHarness = Awaited<
  ReturnType<ReturnType<typeof defineHarness>["start"]>
>;

function getOverallStatus(
  checks: { status: HealthCheckStatus }[],
): HealthCheckStatus {
  if (checks.some((check) => check.status === "critical")) {
    return "critical";
  }

  if (checks.some((check) => check.status === "warning")) {
    return "warning";
  }

  return "healthy";
}

export async function runMaintenanceAgent(
  harness: OmegaHarness,
  existingCheckpointId?: string,
) {
  const checkpointId = existingCheckpointId ?? randomUUID();

  let maintenanceProcessId = "";

  // 1. Create or resume the maintenance checkpoint.
  if (existingCheckpointId) {
    const updated = updateCheckpoint(checkpointId, {
      status: "running",
      currentStep: "recovering-maintenance",
      error: undefined,
    });

    if (!updated) {
      throw new Error(
        `Maintenance checkpoint ${checkpointId} was not found.`,
      );
    }
  } else {
    createCheckpoint(checkpointId, "job-maintenance", {
      process: "job-maintenance",
    });

    updateCheckpoint(checkpointId, {
      status: "running",
      currentStep: "initializing-maintenance",
    });
  }

  try {
    // 2. Define the Omega-governed Maintenance Agent.
    const maintenance = harness.defineAgentProcess<MaintenanceReport>({
      name: "job-maintenance",

      duty:
        "Inspect application health, database integrity, schema, job " +
        "sources, workflow checkpoints, intelligence data, developer " +
        "project configuration, TypeScript settings, dependencies, Git " +
        "metadata, and code-quality configuration. Report problems " +
        "without modifying application data or project files.",

      scopes: [
        "database-health-read",
        "source-health-read",
        "workflow-health-read",
        "developer-project-health-read",
        "maintenance-report-write",
      ],

      main: async (ctx) => {
        maintenanceProcessId = ctx.processId;

        const startedAt = new Date().toISOString();

        ctx.log("Maintenance Agent started.", {
          processId: ctx.processId,
        });

        if (ctx.signal.aborted) {
          throw new Error(
            "Maintenance process was stopped before health checks.",
          );
        }

        updateCheckpoint(checkpointId, {
          currentStep: "running-health-checks",
          state: {
            process: "job-maintenance",
            processId: ctx.processId,
            startedAt,
          },
        });

        // 3. Run application and developer health checks.
        const applicationChecks = runHealthChecks(checkpointId);
        const developerChecks = runDeveloperHealthChecks();
        const checks = [...applicationChecks, ...developerChecks];

        const report: MaintenanceReport = {
          startedAt,
          completedAt: new Date().toISOString(),
          overallStatus: getOverallStatus(checks),
          totalChecks: checks.length,
          healthyChecks: checks.filter(
            (check) => check.status === "healthy",
          ).length,
          warningChecks: checks.filter(
            (check) => check.status === "warning",
          ).length,
          criticalChecks: checks.filter(
            (check) => check.status === "critical",
          ).length,
          checks,
        };

        ctx.log("Maintenance health checks completed.", {
          overallStatus: report.overallStatus,
          totalChecks: report.totalChecks,
          healthyChecks: report.healthyChecks,
          warningChecks: report.warningChecks,
          criticalChecks: report.criticalChecks,
        });

        return report;
      },
    });

    // 4. Execute the Maintenance Agent.
    updateCheckpoint(checkpointId, {
      currentStep: "running-maintenance-agent",
    });

    const execution = await maintenance.start();

    // 5. Persist the final report and execution status.
    if (
      execution.record.status === "stopped" &&
      execution.value
    ) {
      updateCheckpoint(checkpointId, {
        status: "completed",
        currentStep: "maintenance-completed",
        state: {
          process: "job-maintenance",
          processId: maintenanceProcessId,
          report: execution.value,
        },
      });
    } else {
      const errorMessage =
        execution.error?.message ??
        `Maintenance process ended with status: ${execution.record.status}`;

      updateCheckpoint(checkpointId, {
        status: "failed",
        currentStep: "maintenance-failed",
        error: errorMessage,
        state: {
          process: "job-maintenance",
          processId: maintenanceProcessId,
          processStatus: execution.record.status,
          report: execution.value ?? null,
        },
      });
    }

    return {
      checkpointId,
      ...execution,
    };
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : String(error);
    try {
      const current = getCheckpointById(checkpointId);

      const updated = updateCheckpoint(checkpointId, {
        status: "failed",
        currentStep: "maintenance-failed",
        error: errorMessage,
        state: {
          ...(current?.state ?? {}),
          process: "job-maintenance",
          processId: maintenanceProcessId,
        },
      });

      if (!updated) {
        console.error(
          "Maintenance checkpoint could not be updated after failure.",
        );
      }
    } catch (checkpointError) {
      console.error(
        "Failed to persist Maintenance checkpoint failure:",
          checkpointError,
      );
    }
    throw error;
  }
}
