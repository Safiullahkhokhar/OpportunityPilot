
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

import { db, closeDatabase } from "../../src/database/connection.js";
import { initializeDatabase } from "../../src/database/schema.js";

import {
  createCheckpoint,
  updateCheckpoint,
  getCheckpointById,
  getActiveCheckpoints,
  getRecentCheckpoints,
} from "../../src/database/checkpointRepository.js";

describe("Checkpoint Repository", () => {
  const checkpointId = "checkpoint-test-workflow";
  const duplicateCheckpointId = "checkpoint-test-workflow-duplicate";

  beforeAll(() => {
    initializeDatabase();
  });

  beforeEach(() => {
    // db.prepare("DELETE FROM checkpoints WHERE id = ?").run(checkpointId);
    db.prepare("DELETE FROM checkpoints WHERE id IN (?, ?)").run(
    checkpointId,
    duplicateCheckpointId,
);
  });

  afterAll(() => {
    // db.prepare("DELETE FROM checkpoints WHERE id = ?").run(checkpointId);
    // closeDatabase();
    db.prepare("DELETE FROM checkpoints WHERE id IN (?, ?)").run(
    checkpointId,
    duplicateCheckpointId,
);
  });

  it("should create a pending checkpoint", () => {
    createCheckpoint(checkpointId, "job-discovery", {
      jobsDiscovered: 0,
    });

    const checkpoint = getCheckpointById(checkpointId);

    expect(checkpoint).toBeDefined();
    expect(checkpoint?.workflowName).toBe("job-discovery");
    expect(checkpoint?.status).toBe("pending");
    expect(checkpoint?.state.jobsDiscovered).toBe(0);
  });

  it("should update checkpoint status and current step", () => {
    createCheckpoint(checkpointId, "job-discovery");

    const updated = updateCheckpoint(checkpointId, {
      status: "running",
      currentStep: "scan_sources",
    });

    const checkpoint = getCheckpointById(checkpointId);

    expect(updated).toBe(true);
    expect(checkpoint?.status).toBe("running");
    expect(checkpoint?.currentStep).toBe("scan_sources");
  });

  it("should preserve existing state when updating status only", () => {
    createCheckpoint(checkpointId, "job-discovery", {
      jobsDiscovered: 25,
    });

    updateCheckpoint(checkpointId, {
      status: "running",
    });

    const checkpoint = getCheckpointById(checkpointId);

    expect(checkpoint?.state.jobsDiscovered).toBe(25);
  });

  it("should update workflow state", () => {
    createCheckpoint(checkpointId, "job-discovery");

    updateCheckpoint(checkpointId, {
      state: {
        jobsDiscovered: 100,
        completedSources: ["mock-source"],
      },
    });

    const checkpoint = getCheckpointById(checkpointId);

    expect(checkpoint?.state.jobsDiscovered).toBe(100);
    expect(checkpoint?.state.completedSources).toEqual(["mock-source"]);
  });

  it("should mark completed checkpoints with a completion time", () => {
    createCheckpoint(checkpointId, "job-discovery");

    updateCheckpoint(checkpointId, {
      status: "completed",
    });

    const checkpoint = getCheckpointById(checkpointId);

    expect(checkpoint?.status).toBe("completed");
    expect(checkpoint?.completedAt).toBeDefined();
  });

  it("should store errors for failed checkpoints", () => {
    createCheckpoint(checkpointId, "job-discovery");

    updateCheckpoint(checkpointId, {
      status: "failed",
      error: "Source scanning failed",
    });

    const checkpoint = getCheckpointById(checkpointId);

    expect(checkpoint?.status).toBe("failed");
    expect(checkpoint?.error).toBe("Source scanning failed");
  });

  it("should return false when updating a nonexistent checkpoint", () => {
    expect(
      updateCheckpoint("unknown-checkpoint", {
        status: "completed",
      }),
    ).toBe(false);
  });

  it("should return only pending and running checkpoints", () => {
    createCheckpoint(checkpointId, "job-discovery");

    const active = getActiveCheckpoints();

    expect(
      active.some((checkpoint) => checkpoint.id === checkpointId),
    ).toBe(true);
  });

  it("should respect the recent checkpoint limit", () => {
    createCheckpoint(checkpointId, "job-discovery");

    const recent = getRecentCheckpoints(5);

    expect(recent.length).toBeLessThanOrEqual(5);
  });
    it("should reject a duplicate pending checkpoint for the same workflow", () => {
    createCheckpoint(checkpointId, "job-discovery");

    expect(() =>
      createCheckpoint(duplicateCheckpointId, "job-discovery"),
    ).toThrow();
  });

  it("should reject a duplicate running checkpoint for the same workflow", () => {
    createCheckpoint(checkpointId, "job-discovery");

    updateCheckpoint(checkpointId, {
      status: "running",
    });

    expect(() =>
      createCheckpoint(duplicateCheckpointId, "job-discovery"),
    ).toThrow();
  });

  it("should allow a new checkpoint after the previous one is completed", () => {
    createCheckpoint(checkpointId, "job-discovery");

    updateCheckpoint(checkpointId, {
      status: "completed",
    });

    expect(() =>
      createCheckpoint(duplicateCheckpointId, "job-discovery"),
    ).not.toThrow();
  });

  it("should allow a new checkpoint after the previous one fails", () => {
    createCheckpoint(checkpointId, "job-discovery");

    updateCheckpoint(checkpointId, {
      status: "failed",
      error: "Simulated failure",
    });

    expect(() =>
      createCheckpoint(duplicateCheckpointId, "job-discovery"),
    ).not.toThrow();
  });

});
