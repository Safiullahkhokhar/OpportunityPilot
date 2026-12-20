
// cd ~/OpportunityPilot && cat > src/agents/recoveryManager.ts <<'EOF'
import {
  getActiveCheckpointsByWorkflow,
  updateCheckpoint,
  type CheckpointRecord,
} from "../database/checkpointRepository.js";

import { defineHarness } from "@future-agi/omega-sdk";

import { runScannerAgent } from "./scannerAgent.js";
import { runIntelligenceAgent } from "./intelligenceAgent.js";
import { runMaintenanceAgent } from "./maintenanceAgent.js";

import type { JobSourceConnector } from "../sources/mockSource.js";

type OmegaHarness = Awaited<
  ReturnType<ReturnType<typeof defineHarness>["start"]>
>;

type MaintenanceHarness = OmegaHarness;

export interface RecoveryReport {
  workflowName: string;
  unfinishedCount: number;
  recoveredCount: number;
  failedCount: number;
  checkpoints: CheckpointRecord[];
}

// function recordRecoveryError(
//   checkpointId: string,
//   error: unknown,
// ): void {
//   const message =
//     error instanceof Error ? error.message : String(error);

//   updateCheckpoint(checkpointId, {
//     error: message,
//   });
// }
function recordRecoveryError(
  checkpointId: string,
  error: unknown,
): void {
  const message =
    error instanceof Error ? error.message : String(error);

  try {
    const updated = updateCheckpoint(checkpointId, {
      error: message,
    });

    if (!updated) {
      console.error(
        `Could not record recovery error for checkpoint ${checkpointId}.`,
      );
    }
  } catch (persistenceError) {
    console.error(
      `Failed to persist recovery error for checkpoint ${checkpointId}:`,
      persistenceError,
    );
  }
}

// Inspect unfinished scanner workflows.
export function inspectUnfinishedScannerWorkflows(): RecoveryReport {
  const workflowName = "job-scanner";
  const checkpoints = getActiveCheckpointsByWorkflow(workflowName);

  return {
    workflowName,
    unfinishedCount: checkpoints.length,
    recoveredCount: 0,
    failedCount: 0,
    checkpoints,
  };
}

// Recover unfinished scanner workflows.
export async function recoverUnfinishedScannerWorkflows(
  harness: OmegaHarness,
  availableConnectors: JobSourceConnector[],
): Promise<RecoveryReport> {
  const report = inspectUnfinishedScannerWorkflows();

  let recoveredCount = 0;
  let failedCount = 0;

  for (const checkpoint of report.checkpoints) {
    try {
      const savedSourceIds = checkpoint.state.sourceIds;

      if (!Array.isArray(savedSourceIds)) {
        throw new Error(
          "Scanner checkpoint has invalid source IDs.",
        );
      }

      const sourceIds = savedSourceIds.filter(
        (id): id is string => typeof id === "string",
      );

      const missingSourceIds = sourceIds.filter(
        (id) =>
          !availableConnectors.some(
            (connector) => connector.source.id === id,
          ),
      );

      if (missingSourceIds.length > 0) {
        throw new Error(
          `Some required connectors are unavailable: ${
            missingSourceIds.join(", ")
          }`,
        );
      }

      const connectors = availableConnectors.filter(
        (connector) => sourceIds.includes(connector.source.id),
      );

      const execution = await runScannerAgent(
        harness,
        connectors,
        checkpoint.id,
      );

      if (
        execution.record.status === "stopped" &&
        execution.value
      ) {
        recoveredCount++;
      } else {
        failedCount++;

        recordRecoveryError(
          checkpoint.id,
          execution.error?.message ??
            `Scanner recovery ended with status: ${execution.record.status}`,
        );
      }
    } catch (error) {
      failedCount++;
      recordRecoveryError(checkpoint.id, error);

      console.error(
        `Scanner recovery failed for checkpoint ${checkpoint.id}:`,
        error,
      );
    }
  }

  return {
    ...report,
    recoveredCount,
    failedCount,
    checkpoints: report.checkpoints,
  };
}

// Inspect unfinished intelligence workflows.
export function inspectUnfinishedIntelligenceWorkflows(): RecoveryReport {
  const workflowName = "job-intelligence";
  const checkpoints = getActiveCheckpointsByWorkflow(workflowName);

  return {
    workflowName,
    unfinishedCount: checkpoints.length,
    recoveredCount: 0,
    failedCount: 0,
    checkpoints,
  };
}

// Recover unfinished intelligence workflows.
export async function recoverUnfinishedIntelligenceWorkflows(
  harness: OmegaHarness,
): Promise<RecoveryReport> {
  const report = inspectUnfinishedIntelligenceWorkflows();

  let recoveredCount = 0;
  let failedCount = 0;

  for (const checkpoint of report.checkpoints) {
    try {
      const execution = await runIntelligenceAgent(
        harness,
        checkpoint.id,
      );

      if (
        execution.record.status === "stopped" &&
        execution.value &&
        execution.value.failedEvaluations === 0
      ) {
        recoveredCount++;
      } else {
        failedCount++;

        recordRecoveryError(
          checkpoint.id,
          execution.error?.message ??
            `Intelligence recovery ended with status: ${execution.record.status}`,
        );
      }
    } catch (error) {
      failedCount++;
      recordRecoveryError(checkpoint.id, error);

      console.error(
        `Intelligence recovery failed for checkpoint ${checkpoint.id}:`,
        error,
      );
    }
  }

  return {
    ...report,
    recoveredCount,
    failedCount,
    checkpoints: report.checkpoints,
  };
}

// Inspect unfinished maintenance workflows.
export function inspectUnfinishedMaintenanceWorkflows(): RecoveryReport {
  const workflowName = "job-maintenance";
  const checkpoints = getActiveCheckpointsByWorkflow(workflowName);

  return {
    workflowName,
    unfinishedCount: checkpoints.length,
    recoveredCount: 0,
    failedCount: 0,
    checkpoints,
  };
}

// Recover unfinished maintenance workflows.
export async function recoverUnfinishedMaintenanceWorkflows(
  harness: MaintenanceHarness,
): Promise<RecoveryReport> {
  const report = inspectUnfinishedMaintenanceWorkflows();

  let recoveredCount = 0;
  let failedCount = 0;

  for (const checkpoint of report.checkpoints) {
    try {
      const execution = await runMaintenanceAgent(
        harness,
        checkpoint.id,
      );

      // A critical health report does not mean execution failed.
      if (
        execution.record.status === "stopped" &&
        execution.value
      ) {
        recoveredCount++;
      } else {
        failedCount++;

        recordRecoveryError(
          checkpoint.id,
          execution.error?.message ??
            `Maintenance recovery ended with status: ${execution.record.status}`,
        );
      }
    } catch (error) {
      failedCount++;
      recordRecoveryError(checkpoint.id, error);

      console.error(
        `Maintenance recovery failed for checkpoint ${checkpoint.id}:`,
        error,
      );
    }
  }

  return {
    ...report,
    recoveredCount,
    failedCount,
    checkpoints: report.checkpoints,
  };
}
// EOF
