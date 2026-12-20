
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { db } from "../../src/database/connection.js";
import { initializeDatabase } from "../../src/database/schema.js";

import {
  createCheckpoint,
  updateCheckpoint,
  getCheckpointById,
} from "../../src/database/checkpointRepository.js";

import * as checkpointRepository from "../../src/database/checkpointRepository.js";

import {
  coordinateSourceScans,
} from "../../src/sources/coordinator.js";

import type { JobSourceConnector } from "../../src/sources/mockSource.js";
vi.mock("../../src/sources/coordinator.js", () => ({
  coordinateSourceScans: vi.fn(),
}));
import {
  inspectUnfinishedScannerWorkflows,
  inspectUnfinishedIntelligenceWorkflows,
  recoverUnfinishedIntelligenceWorkflows,
  inspectUnfinishedMaintenanceWorkflows,
  recoverUnfinishedMaintenanceWorkflows,
  recoverUnfinishedScannerWorkflows,
} from "../../src/agents/recoveryManager.js";

function createMockIntelligenceHarness(options?: {
  failedEvaluations?: number;
  shouldThrow?: boolean;
}) {
  return {
    defineAgentProcess: vi.fn((definition: {
      main: (ctx: {
        processId: string;
        signal: AbortSignal;
        log: (...args: unknown[]) => void;
      }) => Promise<unknown>;
    }) => ({
      start: async () => {
        if (options?.shouldThrow) {
          throw new Error("Simulated recovery failure.");
        }

        const value = await definition.main({
          processId: "recovered-intelligence-process",
          signal: new AbortController().signal,
          log: vi.fn(),
        });

        if (options?.failedEvaluations) {
          return {
            record: { status: "stopped" },
            value: {
              ...(value as Record<string, unknown>),
              failedEvaluations: options.failedEvaluations,
            },
          };
        }

        return {
          record: { status: "stopped" },
          value,
        };
      },
    })),
  };
}

function createMockMaintenanceHarness(options?: {
  overallStatus?: "healthy" | "warning" | "critical";
  shouldThrow?: boolean;
}) {
  return {
    defineAgentProcess: vi.fn((definition: {
      main: (ctx: {
        processId: string;
        signal: AbortSignal;
        log: (...args: unknown[]) => void;
      }) => Promise<unknown>;
    }) => ({
      start: async () => {
        if (options?.shouldThrow) {
          throw new Error("Simulated maintenance recovery failure.");
        }

        const value = await definition.main({
          processId: "recovered-maintenance-process",
          signal: new AbortController().signal,
          log: vi.fn(),
        });

        return {
          record: { status: "stopped" },
          value: {
            ...(value as Record<string, unknown>),
            overallStatus: options?.overallStatus ?? "healthy",
          },
        };
      },
    })),
  };
}

describe("Recovery Manager", () => {
  beforeEach(() => {
    initializeDatabase();

    db.exec(`
      DELETE FROM job_matches;
      DELETE FROM candidate_profiles;
      DELETE FROM jobs;
      DELETE FROM sources;
      DELETE FROM checkpoints;
    `);
  });

  describe("Scanner Workflow Recovery", () => {
    it("should detect unfinished scanner workflows", () => {
      createCheckpoint(
        "recovery-test-1",
        "job-scanner",
        { sourceCount: 1 },
      );

      updateCheckpoint("recovery-test-1", {
        status: "running",
        currentStep: "scanning-job-sources",
      });

      const report = inspectUnfinishedScannerWorkflows();

      expect(report.workflowName).toBe("job-scanner");
      expect(report.unfinishedCount).toBe(1);
      expect(report.checkpoints[0].id).toBe("recovery-test-1");
    });

    it("should ignore completed scanner workflows", () => {
      createCheckpoint(
        "recovery-test-2",
        "job-scanner",
        { sourceCount: 1 },
      );

      updateCheckpoint("recovery-test-2", {
        status: "completed",
        currentStep: "scanner-completed",
      });

      const report = inspectUnfinishedScannerWorkflows();

      expect(report.unfinishedCount).toBe(0);
    });
    it("should successfully recover an unfinished scanner workflow", async () => {
    const checkpointId = "scanner-success-recovery";

    const connector: JobSourceConnector = {
      source: {
        id: "recovery-source-A",
        name: "Recovery Source A",
        type: "mock",
        enabled: true,
      },
      async fetchJobs() {
        return [];
      },
    };

    createCheckpoint(checkpointId, "job-scanner", {
      sourceCount: 1,
      sourceIds: ["recovery-source-A"],
      completedSourceIds: [],
      sourceResults: [],
      process: "job-scanner",
    });

    updateCheckpoint(checkpointId, {
      status: "running",
      currentStep: "scanning-job-sources",
    });

    const harness = {
      defineAgentProcess: vi.fn((definition: {
        main: (ctx: {
          processId: string;
          signal: AbortSignal;
          log: (...args: unknown[]) => void;
        }) => Promise<unknown>;
      }) => ({
        start: async () => {
          const value = await definition.main({
            processId: "recovered-scanner-process",
            signal: new AbortController().signal,
            log: vi.fn(),
          });

          return {
            record: { status: "stopped" },
            value,
          };
        },
      })),
    };

    vi.mocked(coordinateSourceScans).mockResolvedValue({
      startedAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      totalSources: 1,
      successfulSources: 1,
      failedSources: 0,
      skippedSources: 0,
      totalJobsSaved: 3,
      results: [
        {
          sourceId: "recovery-source-A",
          status: "success",
          jobsSaved: 3,
        },
      ],
    });

    const report = await recoverUnfinishedScannerWorkflows(
      harness as never,
      [connector],
    );

    expect(report.unfinishedCount).toBe(1);
    expect(report.recoveredCount).toBe(1);
    expect(report.failedCount).toBe(0);

    expect(coordinateSourceScans).toHaveBeenCalledTimes(1);

    const checkpoint = getCheckpointById(checkpointId);

    expect(checkpoint?.status).toBe("completed");
    expect(checkpoint?.id).toBe(checkpointId);
  });

  it("should fail recovery when a required connector is unavailable", async () => {
    const checkpointId = "scanner-missing-connector";

    createCheckpoint(checkpointId, "job-scanner", {
      sourceCount: 1,
      sourceIds: ["missing-source"],
      completedSourceIds: [],
      sourceResults: [],
      process: "job-scanner",
    });

    updateCheckpoint(checkpointId, {
      status: "running",
      currentStep: "scanning-job-sources",
    });

    const consoleSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    try {
      const report = await recoverUnfinishedScannerWorkflows(
        {} as never,
        [],
      );

      expect(report.unfinishedCount).toBe(1);
      expect(report.recoveredCount).toBe(0);
      expect(report.failedCount).toBe(1);
      expect(coordinateSourceScans).not.toHaveBeenCalled();

      const savedCheckpoint = getCheckpointById(
        "scanner-missing-connector",
      );

      expect(savedCheckpoint?.status).toBe("running");

      expect(savedCheckpoint?.error).toContain(
        "Some required connectors are unavailable",
      );
    } finally {
      consoleSpy.mockRestore();
    }
  });

it("should successfully retry recovery when a missing connector becomes available", async () => {
  const checkpointId = "scanner-connector-retry";
  const connector: JobSourceConnector = {
    source: {
      id: "recovery-source-retry",
      name: "Recovery Retry Source",
      type: "mock",
      enabled: true,
    },
    async fetchJobs() {
      return [];
    },
  };
  createCheckpoint(checkpointId, "job-scanner", {
    sourceCount: 1,
    sourceIds: [connector.source.id],
    completedSourceIds: [],
    sourceResults: [],
    process: "job-scanner",
  });

  updateCheckpoint(checkpointId, {
    status: "running",
    currentStep: "scanning-job-sources",
  });

  const consoleSpy = vi
    .spyOn(console, "error")
    .mockImplementation(() => {});

  try {
    // First attempt: connector is unavailable.
    const firstReport = await recoverUnfinishedScannerWorkflows(
      {} as never,
      [],
    );

    expect(firstReport.failedCount).toBe(1);

    let checkpoint = getCheckpointById(checkpointId);

    expect(checkpoint?.status).toBe("running");
    expect(checkpoint?.error).toContain(
      "Some required connectors are unavailable",
    );

    // Second attempt: connector is now available.
    const harness = {
      defineAgentProcess: vi.fn((definition: {
        main: (ctx: {
          processId: string;
          signal: AbortSignal;
          log: (...args: unknown[]) => void;
        }) => Promise<unknown>;
      }) => ({
        start: async () => {
          const value = await definition.main({
            processId: "retry-scanner-process",
            signal: new AbortController().signal,
            log: vi.fn(),
          });

          return {
            record: { status: "stopped" },
            value,
          };
        },
      })),
    };

    vi.mocked(coordinateSourceScans).mockResolvedValue({
      startedAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      totalSources: 1,
      successfulSources: 1,
      failedSources: 0,
      skippedSources: 0,
      totalJobsSaved: 3,
      results: [
        {
          sourceId: connector.source.id,
          status: "success",
          jobsSaved: 3,
        },
      ],
    });

    const secondReport = await recoverUnfinishedScannerWorkflows(
      harness as never,
      [connector],
    );

    expect(secondReport.recoveredCount).toBe(1);
    expect(secondReport.failedCount).toBe(0);

    checkpoint = getCheckpointById(checkpointId);

    expect(checkpoint?.status).toBe("completed");
    expect(checkpoint?.error).toBeNull();
  } finally {
    consoleSpy.mockRestore();
  }
});

it("should continue recovery when saving a checkpoint error fails", async () => {
  createCheckpoint(
    "scanner-persistence-test-1",
    "job-scanner",
    { sourceIds: ["missing-source-A"] },
  );

  // createCheckpoint(
  //   "scanner-persistence-test-2",
  //   "job-scanner",
  //   { sourceIds: ["missing-source-B"] },
  // );

  updateCheckpoint("scanner-persistence-test-1", {
    status: "running",
    currentStep: "scanning-job-sources",
  });

  // updateCheckpoint("scanner-persistence-test-2", {
  //   status: "running",
  //   currentStep: "scanning-job-sources",
  // });

  const originalUpdate = checkpointRepository.updateCheckpoint;

  const updateSpy = vi
    .spyOn(checkpointRepository, "updateCheckpoint")
    .mockImplementation((...args) => {
      if (args[1].error !== undefined) {
        throw new Error("Recovery error persistence crashed");
      }

      return originalUpdate(...args);
    });

  const consoleSpy = vi
    .spyOn(console, "error")
    .mockImplementation(() => {});

  try {
    const report = await recoverUnfinishedScannerWorkflows(
      {} as never,
      [],
    );

    expect(report.unfinishedCount).toBe(1);
    expect(report.recoveredCount).toBe(0);
    expect(report.failedCount).toBe(1);
  } finally {
    updateSpy.mockRestore();
    consoleSpy.mockRestore();
  }
});
});


  describe("Intelligence Workflow Recovery", () => {

    it("should detect unfinished intelligence workflows", () => {
      createCheckpoint(
        "intelligence-recovery-test-1",
        "job-intelligence",
        { process: "job-intelligence" },
      );

      updateCheckpoint("intelligence-recovery-test-1", {
        status: "running",
        currentStep: "evaluating-candidate-job-matches",
      });

      const report = inspectUnfinishedIntelligenceWorkflows();

      expect(report.workflowName).toBe("job-intelligence");
      expect(report.unfinishedCount).toBe(1);
      expect(report.checkpoints[0].id).toBe(
        "intelligence-recovery-test-1",
      );
    });

    it("should ignore completed intelligence workflows", () => {
      createCheckpoint(
        "intelligence-recovery-test-2",
        "job-intelligence",
        { process: "job-intelligence" },
      );

      updateCheckpoint("intelligence-recovery-test-2", {
        status: "completed",
        currentStep: "intelligence-completed",
      });

      const report = inspectUnfinishedIntelligenceWorkflows();

      expect(report.unfinishedCount).toBe(0);
    });





    it("should count recovery as failed when evaluations fail", async () => {
      const checkpointId = "intelligence-failed-evaluation";

      createCheckpoint(
        checkpointId,
        "job-intelligence",
        { process: "job-intelligence" },
      );

      updateCheckpoint(checkpointId, {
        status: "running",
        currentStep: "evaluating-candidate-job-matches",
      });

      const harness = createMockIntelligenceHarness({
        failedEvaluations: 1,
      });

      const report = await recoverUnfinishedIntelligenceWorkflows(
        harness as never,
      );

      expect(report.unfinishedCount).toBe(1);
      expect(report.recoveredCount).toBe(0);
      expect(report.failedCount).toBe(1);
    });

    it("should count recovery as failed when the agent throws an error", async () => {
      const checkpointId = "intelligence-agent-error";

      createCheckpoint(
        checkpointId,
        "job-intelligence",
        { process: "job-intelligence" },
      );

      updateCheckpoint(checkpointId, {
        status: "running",
        currentStep: "evaluating-candidate-job-matches",
      });

      const harness = createMockIntelligenceHarness({
        shouldThrow: true,
      });

      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});

      try {
        const report = await recoverUnfinishedIntelligenceWorkflows(
          harness as never,
        );

        expect(report.unfinishedCount).toBe(1);
        expect(report.recoveredCount).toBe(0);
        expect(report.failedCount).toBe(1);
      } finally {
        consoleSpy.mockRestore();
      }
    });

    it("should reuse the original checkpoint ID during recovery", async () => {
      const checkpointId = "intelligence-preserve-checkpoint";

      createCheckpoint(
        checkpointId,
        "job-intelligence",
        { process: "job-intelligence" },
      );

      updateCheckpoint(checkpointId, {
        status: "running",
        currentStep: "evaluating-candidate-job-matches",
      });

      const harness = createMockIntelligenceHarness();

      const report = await recoverUnfinishedIntelligenceWorkflows(
        harness as never,
      );

      expect(report.recoveredCount).toBe(1);

      const checkpoint = getCheckpointById(checkpointId);

      expect(checkpoint).toBeDefined();
      expect(checkpoint?.id).toBe(checkpointId);
      expect(checkpoint?.status).toBe("completed");
    });
  });

  describe("Maintenance Workflow Recovery", () => {
    it("should detect unfinished maintenance workflows", () => {
      createCheckpoint(
        "maintenance-recovery-test-1",
        "job-maintenance",
        { process: "job-maintenance" },
      );

      updateCheckpoint("maintenance-recovery-test-1", {
        status: "running",
        currentStep: "running-health-checks",
      });

      const report = inspectUnfinishedMaintenanceWorkflows();

      expect(report.workflowName).toBe("job-maintenance");
      expect(report.unfinishedCount).toBe(1);
      expect(report.checkpoints[0].id).toBe(
        "maintenance-recovery-test-1",
      );
    });

    it("should ignore completed maintenance workflows", () => {
      createCheckpoint(
        "maintenance-recovery-test-2",
        "job-maintenance",
        { process: "job-maintenance" },
      );

      updateCheckpoint("maintenance-recovery-test-2", {
        status: "completed",
        currentStep: "maintenance-completed",
      });

      const report = inspectUnfinishedMaintenanceWorkflows();

      expect(report.unfinishedCount).toBe(0);
    });

    it("should successfully recover an unfinished maintenance workflow", async () => {
      const checkpointId = "maintenance-success-recovery";

      createCheckpoint(
        checkpointId,
        "job-maintenance",
        { process: "job-maintenance" },
      );

      updateCheckpoint(checkpointId, {
        status: "running",
        currentStep: "running-health-checks",
      });

      const harness = createMockMaintenanceHarness();

      const report = await recoverUnfinishedMaintenanceWorkflows(
        harness as never,
      );

      expect(report.unfinishedCount).toBe(1);
      expect(report.recoveredCount).toBe(1);
      expect(report.failedCount).toBe(0);

      expect(harness.defineAgentProcess).toHaveBeenCalledTimes(1);

      const checkpoint = getCheckpointById(checkpointId);

      expect(checkpoint?.status).toBe("completed");
      expect(checkpoint?.currentStep).toBe("maintenance-completed");
    });

    it("should count recovery as successful even when the health report is critical", async () => {
      const checkpointId = "maintenance-critical-report";

      createCheckpoint(
        checkpointId,
        "job-maintenance",
        { process: "job-maintenance" },
      );

      updateCheckpoint(checkpointId, {
        status: "running",
        currentStep: "running-health-checks",
      });

      const harness = createMockMaintenanceHarness({
        overallStatus: "critical",
      });

      const report = await recoverUnfinishedMaintenanceWorkflows(
        harness as never,
      );

      expect(report.recoveredCount).toBe(1);
      expect(report.failedCount).toBe(0);

      const checkpoint = getCheckpointById(checkpointId);

      expect(checkpoint?.status).toBe("completed");
      expect(
        (checkpoint?.state.report as { overallStatus: string })
          .overallStatus,
      ).toBe("critical");
    });

    it("should count recovery as failed when the agent throws an error", async () => {
      const checkpointId = "maintenance-agent-error";

      createCheckpoint(
        checkpointId,
        "job-maintenance",
        { process: "job-maintenance" },
      );

      updateCheckpoint(checkpointId, {
        status: "running",
        currentStep: "running-health-checks",
      });

      const harness = createMockMaintenanceHarness({
        shouldThrow: true,
      });

      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});

      try {
        const report = await recoverUnfinishedMaintenanceWorkflows(
          harness as never,
        );

        expect(report.unfinishedCount).toBe(1);
        expect(report.recoveredCount).toBe(0);
        expect(report.failedCount).toBe(1);
      } finally {
        consoleSpy.mockRestore();
      }
    });
  });
});
