
import {
  describe,
  it,
  expect,
  beforeAll,
  beforeEach,
  afterAll,
} from "vitest";

import { db, closeDatabase } from "../../src/database/connection.js";
import { initializeDatabase } from "../../src/database/schema.js";

import {
  coordinateSourceScans,
} from "../../src/sources/coordinator.js";

import { mockJobSource } from "../../src/sources/mockSource.js";

describe("Multi-Source Coordinator", () => {
  beforeAll(() => {
    initializeDatabase();
  });

  beforeEach(() => {
    db.exec(`
      DELETE FROM scan_history;
      DELETE FROM jobs;
      DELETE FROM checkpoints;
      DELETE FROM sources;
    `);
  });

  afterAll(() => {
    closeDatabase();
  });

  it("should scan multiple sources successfully", async () => {
    const secondSource = {
      ...mockJobSource,
      source: {
        ...mockJobSource.source,
        id: "mock-source-2",
        name: "Second Mock Source",
      },
    };

    const result = await coordinateSourceScans([
      mockJobSource,
      secondSource,
    ]);

    expect(result.totalSources).toBe(2);
    expect(result.successfulSources).toBe(2);
    expect(result.failedSources).toBe(0);
    expect(result.totalJobsSaved).toBeGreaterThan(0);
  });

  it("should continue scanning when one source fails", async () => {
    const failingSource = {
      source: {
        ...mockJobSource.source,
        id: "failing-source",
      },
      async fetchJobs() {
        throw new Error("Source unavailable");
      },
    };

    const result = await coordinateSourceScans([
      mockJobSource,
      failingSource,
    ]);

    expect(result.totalSources).toBe(2);
    expect(result.successfulSources).toBe(1);
    expect(result.failedSources).toBe(1);
  });

  it("should count disabled sources as skipped", async () => {
    const disabledSource = {
      source: {
        ...mockJobSource.source,
        id: "disabled-source",
        enabled: false,
      },
      async fetchJobs() {
        throw new Error("Disabled source must not run");
      },
    };

    const result = await coordinateSourceScans([
      mockJobSource,
      disabledSource,
    ]);

    expect(result.successfulSources).toBe(1);
    expect(result.skippedSources).toBe(1);
    expect(result.failedSources).toBe(0);
  });

  it("should reject duplicate source IDs", async () => {
    await expect(
      coordinateSourceScans([
        mockJobSource,
        mockJobSource,
      ]),
    ).rejects.toThrow("Duplicate source IDs are not allowed.");
  });

  it("should return zero counts for an empty source list", async () => {
    const result = await coordinateSourceScans([]);

    expect(result.totalSources).toBe(0);
    expect(result.totalJobsSaved).toBe(0);
    expect(result.results).toHaveLength(0);
  });

  it("should skip completed sources and report remaining source progress", async () => {
    const completedSource = mockJobSource.source.id;

    const secondSource = {
      ...mockJobSource,
      source: {
        ...mockJobSource.source,
        id: "recovery-test-source",
        name: "Recovery Test Source",
      },
    };

    const progressResults: string[] = [];

    const result = await coordinateSourceScans(
      [mockJobSource, secondSource],
      {
        completedSourceIds: [completedSource],
        onSourceComplete: (scanResult) => {
          progressResults.push(scanResult.sourceId);
        },
      },
    );

    expect(result.totalSources).toBe(1);
    expect(result.successfulSources).toBe(1);
    expect(result.failedSources).toBe(0);

    expect(
      result.results.map((item) => item.sourceId),
    ).toEqual(["recovery-test-source"]);

    expect(progressResults).toEqual(["recovery-test-source"]);
  });
});
