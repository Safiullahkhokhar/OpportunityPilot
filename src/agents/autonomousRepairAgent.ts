
import { randomUUID } from "node:crypto";
import { defineHarness } from "@future-agi/omega-sdk";
import { runTirionRepair } from "../maintenance/tirionRepairRunner.js";
import {
  createCheckpoint,
  updateCheckpoint,
} from "../database/checkpointRepository.js";

type OmegaHarness = Awaited<
  ReturnType<ReturnType<typeof defineHarness>["start"]>
>;

/**
 * Autonomous Repair Workflow for bounded repair tasks.
 */
export async function startAutonomousRepair(
  harness: OmegaHarness,
  prompt: string,
  timeoutMs: number = 300_000,
) {
  const checkpointId = randomUUID();
  let processId = "";

  createCheckpoint(checkpointId, "developer-repair", {
    process: "developer-repair",
  });

  updateCheckpoint(checkpointId, {
    status: "running",
    currentStep: "initializing-repair",
  });

  try {
    const agent = harness.defineAgentProcess({
      name: "developer-repair",

      duty: "Execute autonomous repair based on diagnostic report.",

      scopes: [
        "developer-repair-execute",
      ],

      main: async (ctx) => {
        processId = ctx.processId;

        ctx.log("Autonomous Repair Agent started.", {
          processId: ctx.processId,
        });

        if (ctx.signal.aborted) {
          throw new Error(
            "Autonomous repair were stopped before execution.",
          );
        }

        updateCheckpoint(checkpointId, {
          currentStep: "executing-tirion-repair",
          state: {
            process: "developer-repair",
            processId: ctx.processId,
            prompt,
          },
        });

        const result = await runTirionRepair(prompt, timeoutMs);

        ctx.log("Autonomous repair completed.", {
          success: result.success,
        });

        return result;
      },
    });

    updateCheckpoint(checkpointId, {
      currentStep: "running-repair-agent",
    });

    const execution = await agent.start();

    if (
      execution.record.status === "stopped" &&
      execution.value
    ) {
      if (execution.value.success) {
        updateCheckpoint(checkpointId, {
          status: "completed",
          currentStep: "repair-completed",
          state: {
            process: "developer-repair",
            processId,
            result: execution.value,
          },
        });
      } else {
        updateCheckpoint(checkpointId, {
          status: "failed",
          currentStep: "repair-failed",
          error: execution.value.message,
          state: {
            process: "developer-repair",
            processId,
            result: execution.value,
          },
        });
      }
    } else {
      const errorMessage =
        execution.error?.message ??
        `Autonomous repair ended with status: ${execution.record.status}`;

      updateCheckpoint(checkpointId, {
        status: "failed",
        currentStep: "repair-failed",
        error: errorMessage,
        state: {
          process: "developer-repair",
          processId,
        },
      });
    }

    return execution.value;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    updateCheckpoint(checkpointId, {
      status: "failed",
      currentStep: "repair-failed",
      error: errorMessage,
      state: {
        process: "developer-repair",
        processId,
      },
    });
    throw error;
  }
}
