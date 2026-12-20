import { randomUUID } from "node:crypto";
import { defineHarness } from "@future-agi/omega-sdk";

import {
  createCheckpoint,
  updateCheckpoint,
  getCheckpointById,
} from "../database/checkpointRepository.js";

import {
  runDeveloperDiagnostics,
} from "../maintenance/developerDiagnosticRunner.js";

type OmegaHarness = Awaited<
  ReturnType<ReturnType<typeof defineHarness>["start"]>
>;

export async function runDeveloperDiagnosticsAgent(
  harness: OmegaHarness,
) {
  const checkpointId = randomUUID();
  let processId = "";

  createCheckpoint(checkpointId, "developer-diagnostics", {
    process: "developer-diagnostics",
  });

  updateCheckpoint(checkpointId, {
    status: "running",
    currentStep: "initializing-diagnostics",
  });

  try {
    const agent = harness.defineAgentProcess({
      name: "developer-diagnostics",

      duty:
        "Execute developer diagnostics for the project, including " +
        "TypeScript build, automated tests, and Git working-tree " +
        "status. Report results without modifying project files.",

      scopes: [
        "developer-diagnostics-execute",
        "developer-diagnostics-report-write",
      ],

      main: async (ctx) => {
        processId = ctx.processId;

        ctx.log("Developer Diagnostics Agent started.", {
          processId: ctx.processId,
        });

        if (ctx.signal.aborted) {
          throw new Error(
            "Developer diagnostics were stopped before execution.",
          );
        }

        updateCheckpoint(checkpointId, {
          currentStep: "running-developer-diagnostics",
          state: {
            process: "developer-diagnostics",
            processId: ctx.processId,
          },
        });

        const report = await runDeveloperDiagnostics();

        ctx.log("Developer diagnostics completed.", {
          totalDiagnostics: report.totalDiagnostics,
          passed: report.passed,
          failed: report.failed,
          timedOut: report.timedOut,
          errors: report.errors,
        });

        return report;
      },
    });

    updateCheckpoint(checkpointId, {
      currentStep: "running-diagnostics-agent",
    });

    const execution = await agent.start();

    if (
      execution.record.status === "stopped" &&
      execution.value
    ) {
      updateCheckpoint(checkpointId, {
        status: "completed",
        currentStep: "developer-diagnostics-completed",
        state: {
          process: "developer-diagnostics",
          processId,
          report: execution.value,
        },
      });
    } else {
      const errorMessage =
        execution.error?.message ??
        `Developer diagnostics ended with status: ${execution.record.status}`;

      updateCheckpoint(checkpointId, {
        status: "failed",
        currentStep: "developer-diagnostics-failed",
        error: errorMessage,
        state: {
          process: "developer-diagnostics",
          processId,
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

      updateCheckpoint(checkpointId, {
        status: "failed",
        currentStep: "developer-diagnostics-failed",
        error: errorMessage,
        state: {
          ...(current?.state ?? {}),
          process: "developer-diagnostics",
          processId,
        },
      });
    } catch (checkpointError) {
      console.error(
        "Failed to persist developer diagnostics failure:",
        checkpointError,
      );
    }

    throw error;
  }
}
