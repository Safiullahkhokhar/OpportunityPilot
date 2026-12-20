
import {
  afterAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { defineHarness } from "@future-agi/omega-sdk";

import {
  db,
  closeDatabase,
} from "../../src/database/connection.js";

import {
  initializeDatabase,
} from "../../src/database/schema.js";

import {
  getCheckpointById,
} from "../../src/database/checkpointRepository.js";

import * as checkpointRepository from "../../src/database/checkpointRepository.js";

import {
  runMaintenanceAgent,
} from "../../src/agents/maintenanceAgent.js";

// import {
//   runMaintenanceAgent,
// } from "./maintenanceAgent.js";

type OmegaHarness = Awaited<
  ReturnType<ReturnType<typeof defineHarness>["start"]>
>;

function createMockHarness(
  status: "stopped" | "failed" = "stopped",
) {
  const start = vi.fn(async () => ({
    record: { status },
    value: status === "stopped"
      ? {
          startedAt: new Date().toISOString(),
          completedAt: new Date().toISOString(),
          overallStatus: "healthy" as const,
          totalChecks: 10,
          healthyChecks: 10,
          warningChecks: 0,
          criticalChecks: 0,
          checks: [],
        }
      : undefined,
    error: status === "failed"
      ? new Error("Simulated maintenance failure")
      : undefined,
  }));

  const defineAgentProcess = vi.fn(() => ({
    start,
  }));

  return {
    harness: {
      defineAgentProcess,
    } as unknown as OmegaHarness,
    defineAgentProcess,
    start,
  };
}

describe("Maintenance Agent", () => {
  beforeEach(() => {
    initializeDatabase();

    db.exec(`
      DELETE FROM job_matches;
      DELETE FROM candidate_profiles;
      DELETE FROM jobs;
      DELETE FROM sources;
      DELETE FROM scan_history;
      DELETE FROM checkpoints;
    `);
  });

  afterAll(() => {
    closeDatabase();
  });

  it("should define and execute the Omega Maintenance Agent", async () => {
    const mock = createMockHarness();

    const result = await runMaintenanceAgent(mock.harness);

    expect(mock.defineAgentProcess).toHaveBeenCalledOnce();
    expect(mock.start).toHaveBeenCalledOnce();
    expect(result.checkpointId).toBeDefined();
  });

  it("should complete the maintenance checkpoint after successful execution", async () => {
    const mock = createMockHarness();

    const result = await runMaintenanceAgent(mock.harness);

    const checkpoint = getCheckpointById(result.checkpointId);

    expect(checkpoint?.status).toBe("completed");
    expect(checkpoint?.currentStep).toBe("maintenance-completed");
  });

  it("should persist the maintenance report", async () => {
    const mock = createMockHarness();

    const result = await runMaintenanceAgent(mock.harness);

    const checkpoint = getCheckpointById(result.checkpointId);

    expect(checkpoint?.state.report).toBeDefined();
    expect(
      (checkpoint?.state.report as { totalChecks: number }).totalChecks,
    ).toBe(10);
  });

  it("should mark the checkpoint failed when Omega execution fails", async () => {
    const mock = createMockHarness("failed");

    const result = await runMaintenanceAgent(mock.harness);

    const checkpoint = getCheckpointById(result.checkpointId);

    expect(checkpoint?.status).toBe("failed");
    expect(checkpoint?.error).toContain(
      "Simulated maintenance failure",
    );
  });

  it("should reject recovery when the checkpoint does not exist", async () => {
    const mock = createMockHarness();

    await expect(
      runMaintenanceAgent(mock.harness, "missing-checkpoint"),
    ).rejects.toThrow("was not found");

    expect(mock.defineAgentProcess).not.toHaveBeenCalled();
  });

      it("should preserve the original error when checkpoint failure persistence throws", async () => {
    const mock = createMockHarness();

    mock.start.mockRejectedValue(
      new Error("Maintenance execution crashed"),
    );

    const originalUpdate = checkpointRepository.updateCheckpoint;

    const updateSpy = vi
      .spyOn(checkpointRepository, "updateCheckpoint")
      .mockImplementation((...args) => {
        if (args[1].status === "failed") {
          throw new Error("Checkpoint database failure");
        }

        return originalUpdate(...args);
      });

    try {
      await expect(
        runMaintenanceAgent(mock.harness),
      ).rejects.toThrow("Maintenance execution crashed");
    } finally {
      updateSpy.mockRestore();
    }
  });
});
