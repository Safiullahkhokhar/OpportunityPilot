
import {
  afterAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { db, closeDatabase } from "../../src/database/connection.js";
import * as checkpointRepository from "../../src/database/checkpointRepository.js";
import { initializeDatabase } from "../../src/database/schema.js";

import {
  createCheckpoint,
  getCheckpointById,
} from "../../src/database/checkpointRepository.js";

import {
  runScannerAgent,
} from "../../src/agents/scannerAgent.js";

import {
  coordinateSourceScans,
} from "../../src/sources/coordinator.js";

import type { JobSourceConnector } from "../../src/sources/mockSource.js";

vi.mock("../../src/sources/coordinator.js", () => ({
  coordinateSourceScans: vi.fn(),
}));

describe("Scanner Agent", () => {
  const connector: JobSourceConnector = {
    source: {
      id: "scanner-agent-test-source",
      name: "Scanner Agent Test Source",
      type: "mock",
      enabled: true,
    },
    async fetchJobs() {
      return [];
    },
  };

  const coordinatorResult = {
    totalSources: 1,
    successfulSources: 1,
    failedSources: 0,
    totalJobsSaved: 5,
  } as Awaited<ReturnType<typeof coordinateSourceScans>>;

  function createMockHarness() {
    return {
      defineAgentProcess: vi.fn((definition: {
        main: (ctx: {
          processId: string;
          signal: AbortSignal;
          log: (...args: unknown[]) => void;
        }) => Promise<unknown>;
      }) => ({
        start: async () => {
          const value = await definition.main({
            processId: "test-process-123",
            signal: new AbortController().signal,
            log: vi.fn(),
          });

          return {
            record: {
              status: "stopped",
            },
            value,
          };
        },
      })),
    };
  }

  beforeEach(() => {
    initializeDatabase();

    db.exec("DELETE FROM checkpoints");

    vi.clearAllMocks();
    vi.mocked(coordinateSourceScans).mockResolvedValue(
      coordinatorResult,
    );
  });

  afterAll(() => {
    closeDatabase();
  });

  it("should create a checkpoint and complete the scanner workflow", async () => {
    const harness = createMockHarness();

    const result = await runScannerAgent(
      harness as never,
      [connector],
    );

    expect(result.checkpointId).toBeDefined();

    expect(
      result.record.status,
    ).toBe("stopped");

    const checkpoint = getCheckpointById(result.checkpointId);

    expect(checkpoint).toBeDefined();
    expect(checkpoint?.workflowName).toBe("job-scanner");
    expect(checkpoint?.status).toBe("completed");
    expect(checkpoint?.currentStep).toBe("scanner-completed");

    expect(checkpoint?.state.processId).toBe("test-process-123");
  });

  it("should call the source coordinator", async () => {
    const harness = createMockHarness();

    await runScannerAgent(
      harness as never,
      [connector],
    );

    expect(coordinateSourceScans).toHaveBeenCalledTimes(1);
    expect(coordinateSourceScans).toHaveBeenCalledWith(
      [connector],
      expect.objectContaining({
        completedSourceIds: [],
        onSourceComplete: expect.any(Function),
      }),
    );
  });

  it("should mark the checkpoint as failed when scanning throws an error", async () => {
    vi.mocked(coordinateSourceScans).mockRejectedValue(
      new Error("Source scanning failed"),
    );

    const harness = createMockHarness();

    await expect(
      runScannerAgent(harness as never, [connector]),
    ).rejects.toThrow("Source scanning failed");

    const checkpoints = db.prepare(`
      SELECT * FROM checkpoints
      WHERE workflow_name = 'job-scanner'
    `).all() as Array<{ id: string }>;

    expect(checkpoints).toHaveLength(1);

    const checkpoint = getCheckpointById(checkpoints[0].id);

    expect(checkpoint?.status).toBe("failed");
    expect(checkpoint?.currentStep).toBe("scanner-failed");
    expect(checkpoint?.error).toBe("Source scanning failed");
  });

  it("should preserve the original error when checkpoint failure update throws", async () => {
    vi.mocked(coordinateSourceScans).mockRejectedValue(
      new Error("Source scanning failed"),
    );

    const originalUpdateCheckpoint =
      checkpointRepository.updateCheckpoint.bind(checkpointRepository);

    const updateSpy = vi
      .spyOn(checkpointRepository, "updateCheckpoint")
      .mockImplementation((id, updates) => {
        if (updates.status === "failed") {
          throw new Error("Database update failed");
        }

        return originalUpdateCheckpoint(id, updates);
      });

    const harness = createMockHarness();

    await expect(
      runScannerAgent(harness as never, [connector]),
    ).rejects.toThrow("Source scanning failed");

    expect(updateSpy).toHaveBeenCalled();

    updateSpy.mockRestore();
  });

  it("should reuse an existing checkpoint during recovery", async () => {
    const checkpointId = "scanner-recovery-test";

    db.prepare(`
      INSERT INTO checkpoints (
        id,
        workflow_name,
        status,
        state_json,
        started_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      checkpointId,
      "job-scanner",
      "running",
      JSON.stringify({
        sourceCount: 1,
        sourceIds: [connector.source.id],
      }),
      new Date().toISOString(),
      new Date().toISOString(),
    );

    const harness = createMockHarness();

    const result = await runScannerAgent(
      harness as never,
      [connector],
      checkpointId,
    );

    expect(result.checkpointId).toBe(checkpointId);

    const checkpoint = getCheckpointById(checkpointId);

    expect(checkpoint?.status).toBe("completed");
    expect(checkpoint?.currentStep).toBe("scanner-completed");
  });

  it("should resume after a crash without rescanning completed sources", async () => {
    const checkpointId = "scanner-crash-recovery-test";

    createCheckpoint(checkpointId, "job-scanner", {
      sourceCount: 2,
      sourceIds: ["source-A", "source-B"],
      completedSourceIds: [],
      sourceResults: [],
      process: "job-scanner",
    });

    const sourceA: JobSourceConnector = {
      source: {
        id: "source-A",
        name: "Source A",
        type: "mock",
        enabled: true,
      },
      async fetchJobs() {
        return [];
      },
    };

    const sourceB: JobSourceConnector = {
      source: {
        id: "source-B",
        name: "Source B",
        type: "mock",
        enabled: true,
      },
      async fetchJobs() {
        return [];
      },
    };

    const harness = createMockHarness();

    // First run: Source A completes, then the scanner crashes.
    vi.mocked(coordinateSourceScans).mockImplementationOnce(
      async (_connectors, options) => {
        options?.onSourceComplete?.({
          sourceId: "source-A",
          status: "success",
          jobsSaved: 2,
        });

        throw new Error("Simulated application crash");
      },
    );

    await expect(
      runScannerAgent(
        harness as never,
        [sourceA, sourceB],
        checkpointId,
      ),
    ).rejects.toThrow("Simulated application crash");

    // Verify Source A progress was persisted.
    const interruptedCheckpoint = getCheckpointById(checkpointId);

    expect(interruptedCheckpoint?.status).toBe("failed");
    expect(interruptedCheckpoint?.state.completedSourceIds)
      .toEqual(["source-A"]);

    // Second run: resume the same checkpoint.
    vi.mocked(coordinateSourceScans).mockImplementationOnce(
      async (_connectors, options) => {
        expect(options?.completedSourceIds).toEqual(["source-A"]);

        options?.onSourceComplete?.({
          sourceId: "source-B",
          status: "success",
          jobsSaved: 3,
        });

        return {
          ...coordinatorResult,
          totalSources: 1,
          successfulSources: 1,
          totalJobsSaved: 3,
        };
      },
    );

    const result = await runScannerAgent(
      harness as never,
      [sourceA, sourceB],
      checkpointId,
    );

    expect(result.checkpointId).toBe(checkpointId);

    const recoveredCheckpoint = getCheckpointById(checkpointId);

    expect(recoveredCheckpoint?.status).toBe("completed");
    expect(recoveredCheckpoint?.state.completedSourceIds)
      .toEqual(["source-A", "source-B"]);

    expect(coordinateSourceScans).toHaveBeenCalledTimes(2);
  });

});
