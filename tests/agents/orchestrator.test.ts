
import {
  afterAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { initializeDatabase } from "../../src/database/schema.js";
import { db, closeDatabase } from "../../src/database/connection.js";

const mocks = vi.hoisted(() => ({
  runScannerAgent: vi.fn(),
  runIntelligenceAgent: vi.fn(),
  runMaintenanceAgent: vi.fn(),

  recoverUnfinishedScannerWorkflows: vi.fn(),
  recoverUnfinishedIntelligenceWorkflows: vi.fn(),
  recoverUnfinishedMaintenanceWorkflows: vi.fn(),
}));

vi.mock("../../src/agents/scannerAgent.js", () => ({
  runScannerAgent: mocks.runScannerAgent,
}));

vi.mock("../../src/agents/intelligenceAgent.js", () => ({
  runIntelligenceAgent: mocks.runIntelligenceAgent,
}));

vi.mock("../../src/agents/maintenanceAgent.js", () => ({
  runMaintenanceAgent: mocks.runMaintenanceAgent,
}));

vi.mock("../../src/agents/recoveryManager.js", () => ({
  recoverUnfinishedScannerWorkflows:
    mocks.recoverUnfinishedScannerWorkflows,

  recoverUnfinishedIntelligenceWorkflows:
    mocks.recoverUnfinishedIntelligenceWorkflows,

  recoverUnfinishedMaintenanceWorkflows:
    mocks.recoverUnfinishedMaintenanceWorkflows,
}));

import { runOpportunityPilot } from "../../src/agents/orchestrator.js";

const successfulExecution = {
  record: { status: "stopped" },
  value: {},
};

function recoveryReport(
  workflowName: string,
  unfinishedCount = 0,
  recoveredCount = 0,
  failedCount = 0,
) {
  return {
    workflowName,
    unfinishedCount,
    recoveredCount,
    failedCount,
    checkpoints: [],
  };
}

afterAll(() => {
  closeDatabase();
});

describe("OpportunityPilot Orchestrator", () => {
  const harness = {} as Parameters<typeof runOpportunityPilot>[0];

  beforeEach(() => {
    initializeDatabase();
    db.exec("DELETE FROM checkpoints");
    vi.resetAllMocks();

    mocks.recoverUnfinishedScannerWorkflows.mockResolvedValue(
      recoveryReport("job-scanner"),
    );

    mocks.recoverUnfinishedIntelligenceWorkflows.mockResolvedValue(
      recoveryReport("job-intelligence"),
    );

    mocks.recoverUnfinishedMaintenanceWorkflows.mockResolvedValue(
      recoveryReport("job-maintenance"),
    );

    mocks.runScannerAgent.mockResolvedValue({
      ...successfulExecution,
      value: { failedSources: 0 },
    });

    mocks.runIntelligenceAgent.mockResolvedValue({
      ...successfulExecution,
      value: { failedEvaluations: 0 },
    });

    mocks.runMaintenanceAgent.mockResolvedValue(
      successfulExecution,
    );
  });

  it("should return false when Maintenance execution throws an error", async () => {
  mocks.runMaintenanceAgent.mockRejectedValue(
    new Error("Maintenance execution crashed"),
  );

  const result = await runOpportunityPilot(harness);

  expect(result).toBe(false);
});

  it("should return false when Intelligence execution throws an error", async () => {
  mocks.runIntelligenceAgent.mockRejectedValue(
    new Error("Intelligence execution crashed"),
  );

  const result = await runOpportunityPilot(harness);

  expect(result).toBe(false);
  expect(mocks.runMaintenanceAgent).not.toHaveBeenCalled();
});

  it("should execute Scanner, Intelligence and Maintenance in order", async () => {
    const result = await runOpportunityPilot(harness);

    expect(result).toBe(true);

    expect(mocks.runScannerAgent).toHaveBeenCalledTimes(1);
    expect(mocks.runIntelligenceAgent).toHaveBeenCalledTimes(1);
    expect(mocks.runMaintenanceAgent).toHaveBeenCalledTimes(1);

    expect(
      mocks.runScannerAgent.mock.invocationCallOrder[0],
    ).toBeLessThan(
      mocks.runIntelligenceAgent.mock.invocationCallOrder[0],
    );

    expect(
      mocks.runIntelligenceAgent.mock.invocationCallOrder[0],
    ).toBeLessThan(
      mocks.runMaintenanceAgent.mock.invocationCallOrder[0],
    );
  });

  it("should skip Intelligence and Maintenance when Scanner fails", async () => {
    mocks.runScannerAgent.mockResolvedValue({
      record: { status: "stopped" },
      value: { failedSources: 1 },
    });

    const result = await runOpportunityPilot(harness);

    expect(result).toBe(false);
    expect(mocks.runIntelligenceAgent).not.toHaveBeenCalled();
    expect(mocks.runMaintenanceAgent).not.toHaveBeenCalled();
  });

  it("should skip Maintenance when Intelligence fails", async () => {
    mocks.runIntelligenceAgent.mockResolvedValue({
      record: { status: "stopped" },
      value: { failedEvaluations: 1 },
    });

    const result = await runOpportunityPilot(harness);

    expect(result).toBe(false);
    expect(mocks.runMaintenanceAgent).not.toHaveBeenCalled();
  });

  it("should recover existing workflows instead of starting new agents", async () => {
    mocks.recoverUnfinishedScannerWorkflows.mockResolvedValue(
      recoveryReport("job-scanner", 1, 1, 0),
    );

    mocks.recoverUnfinishedIntelligenceWorkflows.mockResolvedValue(
      recoveryReport("job-intelligence", 1, 1, 0),
    );

    mocks.recoverUnfinishedMaintenanceWorkflows.mockResolvedValue(
      recoveryReport("job-maintenance", 1, 1, 0),
    );

    const result = await runOpportunityPilot(harness);

    expect(result).toBe(true);

    expect(mocks.runScannerAgent).not.toHaveBeenCalled();
    expect(mocks.runIntelligenceAgent).not.toHaveBeenCalled();
    expect(mocks.runMaintenanceAgent).not.toHaveBeenCalled();
  });

  it("should return false when Scanner recovery fails", async () => {
    mocks.recoverUnfinishedScannerWorkflows.mockResolvedValue(
      recoveryReport("job-scanner", 1, 0, 1),
    );

    const result = await runOpportunityPilot(harness);

    expect(result).toBe(false);
    expect(mocks.runIntelligenceAgent).not.toHaveBeenCalled();
    expect(mocks.runMaintenanceAgent).not.toHaveBeenCalled();
  });

  it("should return false when Maintenance execution fails", async () => {
    mocks.runMaintenanceAgent.mockResolvedValue({
      record: { status: "stopped" },
      value: undefined,
    });

    const result = await runOpportunityPilot(harness);

    expect(result).toBe(false);
  });

  it("should return false when Scanner recovery throws an error", async () => {
  mocks.recoverUnfinishedScannerWorkflows.mockRejectedValue(
    new Error("Scanner recovery crashed"),
  );

  // s.toThrow(
  //   "Scanner recovery crashed",
  // );
  const result = await runOpportunityPilot(harness);

  expect(result).toBe(false);
  expect(mocks.runIntelligenceAgent).not.toHaveBeenCalled();
  expect(mocks.runMaintenanceAgent).not.toHaveBeenCalled();
});

it("should stop when Intelligence recovery throws an error", async () => {
  mocks.recoverUnfinishedIntelligenceWorkflows.mockRejectedValue(
    new Error("Intelligence recovery crashed"),
  );

  const result = await runOpportunityPilot(harness);

  expect(result).toBe(false);
  expect(mocks.runMaintenanceAgent).not.toHaveBeenCalled();

  expect(mocks.runMaintenanceAgent).not.toHaveBeenCalled();
});

it("should return false when Maintenance recovery throws an error", async () => {
  mocks.recoverUnfinishedMaintenanceWorkflows.mockRejectedValue(
    new Error("Maintenance recovery crashed"),
  );

  const result = await runOpportunityPilot(harness);

  expect(result).toBe(false);
});

it("should return false when Scanner execution throws an error", async () => {
  mocks.runScannerAgent.mockRejectedValue(
    new Error("Scanner execution crashed"),
  );

  const result = await runOpportunityPilot(harness);

  expect(result).toBe(false);
  expect(mocks.runIntelligenceAgent).not.toHaveBeenCalled();
  expect(mocks.runMaintenanceAgent).not.toHaveBeenCalled();
});

});
