
// cd ~/OpportunityPilot && cat > src/agents/intelligenceAgent.ts <<'EOF'
import { randomUUID } from "node:crypto";
import { defineHarness } from "@future-agi/omega-sdk";

import {
  getAllCandidateProfiles,
} from "../database/candidateProfileRepository.js";

import {
  getAllJobs,
} from "../database/jobRepository.js";

import {
  createCheckpoint,
  updateCheckpoint,
  getCheckpointById,
} from "../database/checkpointRepository.js";

import {
  evaluateJobForCandidate,
} from "../intelligence/evaluationEngine.js";

type OmegaHarness = Awaited<
  ReturnType<ReturnType<typeof defineHarness>["start"]>
>;

export interface IntelligenceAgentResult {
  totalCandidates: number;
  totalJobs: number;
  totalEvaluations: number;
  successfulEvaluations: number;
  skippedEvaluations: number;
  failedEvaluations: number;
  errors: string[];
}

function createEvaluationKey(
  candidateId: string,
  jobId: string,
): string {
  return JSON.stringify([candidateId, jobId]);
}

function getStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter(
        (item): item is string => typeof item === "string",
      )
    : [];
}

function getNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : 0;
}

export async function runIntelligenceAgent(
  harness: OmegaHarness,
  existingCheckpointId?: string,
)
{
  const checkpointId = existingCheckpointId ?? randomUUID();

  let intelligenceProcessId = "";

  // 1. Create or load the workflow checkpoint.
  if (existingCheckpointId) {
    const existing = getCheckpointById(checkpointId);

    if (!existing) {
      throw new Error(
        `Intelligence checkpoint ${checkpointId} was not found.`,
      );
    }

    updateCheckpoint(checkpointId, {
      status: "running",
      currentStep: "recovering-intelligence",
      error: undefined,
    });
  } else {
    createCheckpoint(
      checkpointId,
      "job-intelligence",
      {
        process: "job-intelligence",
        processedEvaluationKeys: [],
        successfulEvaluations: 0,
        skippedEvaluations: 0,
        failedEvaluations: 0,
        errors: [],
      },
    );

    updateCheckpoint(checkpointId, {
      status: "running",
      currentStep: "initializing-intelligence",
    });
  }

  try {
    const savedCheckpoint = getCheckpointById(checkpointId);

    if (!savedCheckpoint) {
      throw new Error("Unable to load intelligence checkpoint.");
    }

    const savedState = savedCheckpoint.state;

    // 2. Restore previously persisted progress.
    const processedEvaluationKeys = new Set(
      getStringArray(savedState.processedEvaluationKeys),
    );

    const result: IntelligenceAgentResult = {
      totalCandidates: 0,
      totalJobs: 0,
      totalEvaluations: 0,
      successfulEvaluations: getNumber(
        savedState.successfulEvaluations,
      ),
      skippedEvaluations: getNumber(
        savedState.skippedEvaluations,
      ),
      failedEvaluations: getNumber(
        savedState.failedEvaluations,
      ),
      errors: getStringArray(savedState.errors),
    };

    // 3. Define the Omega-governed Intelligence Agent.
    const intelligence = harness.defineAgentProcess<IntelligenceAgentResult>({
      name: "job-intelligence",

      duty:
        "Evaluate candidate-job compatibility, analyze skill gaps, " +
        "and persist explainable matching results.",

      scopes: [
        "candidate-profile-read",
        "job-read",
        "job-evaluation",
        "job-match-write",
      ],

      main: async (ctx) => {
        intelligenceProcessId = ctx.processId;

        ctx.log("Intelligence Agent started.", {
          processId: ctx.processId,
          previouslyProcessed: processedEvaluationKeys.size,
        });

        if (ctx.signal.aborted) {
          throw new Error(
            "Intelligence process was stopped before evaluation.",
          );
        }

        // 4. Load candidate profiles and available jobs.
        const candidates = getAllCandidateProfiles();
        const jobs = getAllJobs();

        result.totalCandidates = candidates.length;
        result.totalJobs = jobs.length;
        result.totalEvaluations = candidates.length * jobs.length;

        ctx.log("Intelligence evaluation started.", {
          totalCandidates: result.totalCandidates,
          totalJobs: result.totalJobs,
          totalEvaluations: result.totalEvaluations,
          previouslyProcessed: processedEvaluationKeys.size,
        });

        const saveProgress = (currentStep: string) => {
          updateCheckpoint(checkpointId, {
            status: "running",
            currentStep,
            state: {
              process: "job-intelligence",
              processId: ctx.processId,
              totalCandidates: result.totalCandidates,
              totalJobs: result.totalJobs,
              totalEvaluations: result.totalEvaluations,
              processedEvaluationKeys: Array.from(
                processedEvaluationKeys,
              ),
              processedEvaluations: processedEvaluationKeys.size,
              successfulEvaluations: result.successfulEvaluations,
              skippedEvaluations: result.skippedEvaluations,
              failedEvaluations: result.failedEvaluations,
              errors: [...result.errors],
            },
          });
        };

        saveProgress("evaluating-candidate-job-matches");

        // 5. Resume evaluation, skipping previously completed pairs.
        for (const candidate of candidates) {
          for (const job of jobs) {
            if (ctx.signal.aborted) {
              throw new Error(
                "Intelligence process was stopped during evaluation.",
              );
            }

            const evaluationKey = createEvaluationKey(
              candidate.id,
              job.id,
            );

            if (processedEvaluationKeys.has(evaluationKey)) {
              continue;
            }

            try {
              const evaluation = evaluateJobForCandidate(
                candidate.id,
                job.id,
              );

              if (evaluation.status === "evaluated") {
                result.successfulEvaluations++;
              } else {
                result.skippedEvaluations++;

                result.errors.push(
                  `${evaluation.entity} not found for candidate ` +
                  `${candidate.id} and job ${job.id}.`,
                );
              }
            } catch (error) {
              result.failedEvaluations++;

              const message =
                error instanceof Error
                  ? error.message
                  : String(error);

              result.errors.push(
                `Candidate ${candidate.id}, job ${job.id}: ${message}`,
              );
            }

            // Record the outcome before marking the pair processed.
            processedEvaluationKeys.add(evaluationKey);

            // 6. Persist all progress after every evaluation.
            saveProgress("evaluating-candidate-job-matches");
          }
        }

        ctx.log("Intelligence Agent completed.", {
          totalEvaluations: result.totalEvaluations,
          processedEvaluations: processedEvaluationKeys.size,
          successfulEvaluations: result.successfulEvaluations,
          skippedEvaluations: result.skippedEvaluations,
          failedEvaluations: result.failedEvaluations,
        });

        return result;
      },
    });

    // 7. Execute the Intelligence Agent.
    updateCheckpoint(checkpointId, {
      currentStep: "running-intelligence-agent",
    });

    const execution = await intelligence.start();

    // 8. Persist the final execution result.
    if (
      execution.record.status === "stopped" &&
      execution.value &&
      execution.value.failedEvaluations === 0
    ) {
      updateCheckpoint(checkpointId, {
        status: "completed",
        currentStep: "intelligence-completed",
        state: {
          process: "job-intelligence",
          processId: intelligenceProcessId,
          totalCandidates: execution.value.totalCandidates,
          totalJobs: execution.value.totalJobs,
          totalEvaluations: execution.value.totalEvaluations,
          processedEvaluationKeys: Array.from(
            processedEvaluationKeys,
          ),
          processedEvaluations: processedEvaluationKeys.size,
          successfulEvaluations:
            execution.value.successfulEvaluations,
          skippedEvaluations:
            execution.value.skippedEvaluations,
          failedEvaluations:
            execution.value.failedEvaluations,
          errors: execution.value.errors,
          result: execution.value,
        },
      });
    } else {
      const errorMessage =
        execution.value && execution.value.failedEvaluations > 0
          ? `${execution.value.failedEvaluations} candidate-job evaluations failed.`
          : execution.error?.message ??
            `Intelligence process ended with status: ${execution.record.status}`;

      updateCheckpoint(checkpointId, {
        status: "failed",
        currentStep: "intelligence-failed",
        error: errorMessage,
        state: {
          process: "job-intelligence",
          processId: intelligenceProcessId,
          totalCandidates: execution.value?.totalCandidates ?? result.totalCandidates,
          totalJobs: execution.value?.totalJobs ?? result.totalJobs,
          totalEvaluations: execution.value?.totalEvaluations ?? result.totalEvaluations,
          processedEvaluationKeys: Array.from(
            processedEvaluationKeys,
          ),
          processedEvaluations: processedEvaluationKeys.size,
          successfulEvaluations:
            execution.value?.successfulEvaluations ??
            result.successfulEvaluations,
          skippedEvaluations:
            execution.value?.skippedEvaluations ??
            result.skippedEvaluations,
          failedEvaluations:
            execution.value?.failedEvaluations ??
            result.failedEvaluations,
          errors: execution.value?.errors ?? result.errors,
          result: execution.value ?? null,
        },
      });
    }

    return {
      checkpointId,
      ...execution,
    };
  }
  catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : String(error);

    try {
      const current = getCheckpointById(checkpointId);

      const updated = updateCheckpoint(checkpointId, {
        status: "failed",
        currentStep: "intelligence-failed",
        error: errorMessage,
        state: {
          ...(current?.state ?? {}),
          process: "job-intelligence",
          processId: intelligenceProcessId,
        },
      });

      if (!updated) {
        console.error(
          "Intelligence checkpoint could not be updated after failure.",
        );
      }
    } catch (checkpointError) {
      console.error(
        "Failed to persist Intelligence checkpoint failure:",
        checkpointError,
      );
    }

    throw error;
  }
}
