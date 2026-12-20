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

import * as diagnosticRunner from "../../src/maintenance/developerDiagnosticRunner.js";

import {
  runDeveloperDiagnosticsAgent,
} from "../../src/agents/developerDiagnosticsAgent.js";

vi.mock("../../src/maintenance/developerDiagnosticRunner.js", () => ({
  runDeveloperDiagnostics: vi.fn(),
}));

type OmegaHarness = Awaited<
  ReturnType<ReturnType<typeof defineHarness>["start"]>
>;

const mockReport = {
  startedAt: "2026-12-20T10:00:00.000Z",
  completedAt: "2026-12-20T10:00:10.000Z",
  totalDiagnostics: 3,
  passed: 3,
  failed: 0,
  timedOut: 0,
  errors: 0,
  diagnostics: [],
};

function createMockHarness(
  status: "stopped" | "failed" = "stopped",
) {
  const start = vi.fn(async () => ({
    record: { status },
    value: status === "stopped" ? mockReport : undefined,
    error: status === "failed"
      ? new Error("Simulated diagnostics failure")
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

describe("Developer Diagnostics Agent", () => {
  beforeEach(() => {
    initializeDatabase();

    db.exec("DELETE FROM checkpoints");

    vi.mocked(
      diagnosticRunner.runDeveloperDiagnostics,
    ).mockResolvedValue(mockReport);
  });

  afterAll(() => {
    closeDatabase();
  });

  it("should define and execute the Omega Developer Diagnostics Agent", async () => {
    const mock = createMockHarness();

    const result = await runDeveloperDiagnosticsAgent(
      mock.harness,
    );

    expect(mock.defineAgentProcess).toHaveBeenCalledOnce();
    expect(mock.start).toHaveBeenCalledOnce();
    expect(result.checkpointId).toBeDefined();
  });

  it("should complete the checkpoint after successful execution", async () => {
    const mock = createMockHarness();

    const result = await runDeveloperDiagnosticsAgent(
      mock.harness,
    );

    const checkpoint = getCheckpointById(result.checkpointId);

    expect(checkpoint?.status).toBe("completed");
    expect(checkpoint?.currentStep).toBe(
      "developer-diagnostics-completed",
    );
  });

  it("should persist the developer diagnostic report", async () => {
    const mock = createMockHarness();

    const result = await runDeveloperDiagnosticsAgent(
      mock.harness,
    );

    const checkpoint = getCheckpointById(result.checkpointId);

    expect(checkpoint?.state.report).toBeDefined();
    expect(
      (
        checkpoint?.state.report as {
          totalDiagnostics: number;
        }
      ).totalDiagnostics,
    ).toBe(3);
  });

  it("should mark the checkpoint failed when Omega execution fails", async () => {
    const mock = createMockHarness("failed");

    const result = await runDeveloperDiagnosticsAgent(
      mock.harness,
    );

    const checkpoint = getCheckpointById(result.checkpointId);

    expect(checkpoint?.status).toBe("failed");
    expect(checkpoint?.error).toContain(
      "Simulated diagnostics failure",
    );
  });

  it("should not run diagnostics when Omega execution fails before the agent starts", async () => {
    const mock = createMockHarness("failed");

    await runDeveloperDiagnosticsAgent(mock.harness);

    expect(
      diagnosticRunner.runDeveloperDiagnostics,
    ).not.toHaveBeenCalled();
  });
});
