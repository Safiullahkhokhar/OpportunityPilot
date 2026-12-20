import { randomUUID } from "node:crypto";
import { defineHarness } from "@future-agi/omega-sdk";

import {
  coordinateSourceScans,
  type CoordinatorResult,
} from "../sources/coordinator.js";

import type { JobSourceConnector } from "../sources/mockSource.js";

import {
  createCheckpoint,
  updateCheckpoint,
  getCheckpointById,
} from "../database/checkpointRepository.js";

type OmegaHarness = Awaited<
  ReturnType<ReturnType<typeof defineHarness>["start"]>
>;

export async function runScannerAgent(
  harness: OmegaHarness,
  connectors: JobSourceConnector[],
  existingCheckpointId?: string,
) {
  const checkpointId = existingCheckpointId ?? randomUUID();
  let scannerProcessId = "";

  if (existingCheckpointId) {
    const existing = getCheckpointById(checkpointId);

    if (!existing) {
      throw new Error(
        `Scanner checkpoint ${checkpointId} does not exist.`,
      );
    }

    updateCheckpoint(checkpointId, {
      status: "running",
      currentStep: "recovering-scanner",
    });
  } else {
    createCheckpoint(
      checkpointId,
      "job-scanner",
      {
        sourceCount: connectors.length,
        sourceIds: connectors.map(
          (connector) => connector.source.id,
        ),
        completedSourceIds: [],
        sourceResults: [],
        process: "job-scanner",
      },
    );

    updateCheckpoint(checkpointId, {
      status: "running",
      currentStep: "initializing-scanner",
    });
  }

  const savedCheckpoint = getCheckpointById(checkpointId);

  if (!savedCheckpoint) {
    throw new Error("Unable to load scanner checkpoint.");
  }

  const savedState = savedCheckpoint.state;

  const completedSourceIds = Array.isArray(
    savedState.completedSourceIds,
  )
    ? savedState.completedSourceIds.filter(
        (id): id is string => typeof id === "string",
      )
    : [];

  try {
    const scanner = harness.defineAgentProcess<CoordinatorResult>({
      name: "job-scanner",

      duty: "Discover, validate, deduplicate and persist job opportunities.",

      scopes: [
        "job-source-read",
        "job-scan",
        "job-database-write",
      ],

      main: async (ctx) => {
        scannerProcessId = ctx.processId;

        ctx.log("Job Scanner Agent started.", {
          processId: ctx.processId,
          sourceCount: connectors.length,
          completedSourceCount: completedSourceIds.length,
        });

        if (ctx.signal.aborted) {
          throw new Error("Scanner process was stopped before scanning.");
        }

        const result = await coordinateSourceScans(
          connectors,
          {
            completedSourceIds,

            onSourceComplete: (sourceResult) => {
              const current = getCheckpointById(checkpointId);

              if (!current) {
                throw new Error(
                  "Scanner checkpoint disappeared during execution.",
                );
              }

              const previousIds = Array.isArray(
                current.state.completedSourceIds,
              )
                ? current.state.completedSourceIds.filter(
                    (id): id is string => typeof id === "string",
                  )
                : [];

              const previousResults = Array.isArray(
                current.state.sourceResults,
              )
                ? current.state.sourceResults
                : [];

              const nextIds =
                sourceResult.status === "failed"
                  ? previousIds
                  : Array.from(
                      new Set([
                        ...previousIds,
                        sourceResult.sourceId,
                      ]),
                    );

              updateCheckpoint(checkpointId, {
                status: "running",
                currentStep: `source-finished-${sourceResult.sourceId}`,
                state: {
                  ...current.state,
                  completedSourceIds: nextIds,
                  sourceResults: [
                    ...previousResults.filter(
                      (item) =>
                        (item as { sourceId?: string }).sourceId !==
                        sourceResult.sourceId,
                    ),
                    sourceResult,
                  ],
                },
              });
            },
          },
        );

        ctx.log("Job Scanner Agent completed.", {
          totalSources: result.totalSources,
          successfulSources: result.successfulSources,
          failedSources: result.failedSources,
          totalJobsSaved: result.totalJobsSaved,
        });

        return result;
      },
    });

    updateCheckpoint(checkpointId, {
      currentStep: "scanning-job-sources",
    });

    const execution = await scanner.start();

    const current = getCheckpointById(checkpointId);

    if (execution.record.status === "stopped" && execution.value) {
      updateCheckpoint(checkpointId, {
        status: "completed",
        currentStep: "scanner-completed",
        state: {
          ...(current?.state ?? {}),
          sourceCount: connectors.length,
          sourceIds: connectors.map(
            (connector) => connector.source.id,
          ),
          processId: scannerProcessId,
          result: execution.value,
        },
      });
    } else {
      const errorMessage =
        execution.error?.message ??
        `Scanner process ended with status: ${execution.record.status}`;

      updateCheckpoint(checkpointId, {
        status: "failed",
        currentStep: "scanner-failed",
        error: errorMessage,
        state: {
          ...(current?.state ?? {}),
          sourceCount: connectors.length,
          processStatus: execution.record.status,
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
      const updated = updateCheckpoint(checkpointId, {
        status: "failed",
        currentStep: "scanner-failed",
        error: errorMessage,
      });

      if (!updated) {
        console.error(
          "Scanner checkpoint could not be updated after failure.",
        );
      }
    } catch (checkpointError) {
      console.error(
        "Failed to persist Scanner checkpoint failure:",
        checkpointError,
      );
    }

    throw error;
  }
}
