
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
  scanAndPersistSource,
} from "../../src/database/persistedScanner.js";

import {
  getAllJobs,
} from "../../src/database/jobRepository.js";

import {
  getSourceById,
} from "../../src/database/sourceRepository.js";

import {
  getRecentScanHistory,
} from "../../src/database/scanHistoryRepository.js";

import { mockJobSource } from "../../src/sources/mockSource.js";

describe("Persisted Scanner Integration", () => {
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

  it("should scan and save valid jobs into SQLite", async () => {
    const result = await scanAndPersistSource(mockJobSource);

    expect(result.status).toBe("success");
    expect(result.jobsSaved).toBeGreaterThan(0);

    const savedJobs = getAllJobs();

    expect(savedJobs.length).toBe(result.jobsSaved);
  });

  it("should register the source after a successful scan", async () => {
    await scanAndPersistSource(mockJobSource);

    const source = getSourceById(mockJobSource.source.id);

    expect(source).toBeDefined();
    expect(source?.consecutiveFailures).toBe(0);
    expect(source?.lastSuccessAt).toBeDefined();
  });

  it("should record successful scan history", async () => {
    await scanAndPersistSource(mockJobSource);

    const history = getRecentScanHistory(10);

    expect(history.length).toBe(1);
  });

  it("should skip disabled sources", async () => {
    const disabledConnector = {
      source: {
        ...mockJobSource.source,
        id: "disabled-source",
        enabled: false,
      },
      async fetchJobs() {
        throw new Error("Disabled source should not be scanned.");
      },
    };

    const result = await scanAndPersistSource(disabledConnector);

    expect(result.status).toBe("skipped");
    expect(result.jobsSaved).toBe(0);
    expect(getAllJobs()).toHaveLength(0);
    expect(getRecentScanHistory(10)).toHaveLength(0);
  });

  it("should record failed scans", async () => {
    const failingConnector = {
      source: {
        ...mockJobSource.source,
        id: "failing-source",
      },
      async fetchJobs() {
        throw new Error("Network unavailable");
      },
    };

    const result = await scanAndPersistSource(failingConnector);

    expect(result.status).toBe("failed");
    expect(result.error).toBe("Network unavailable");

    const source = getSourceById("failing-source");

    expect(source?.consecutiveFailures).toBe(1);
    expect(source?.lastError).toBe("Network unavailable");

    expect(getRecentScanHistory(10)).toHaveLength(1);
  });

  it("should not save jobs when fetching fails", async () => {
    const failingConnector = {
      source: {
        ...mockJobSource.source,
        id: "failed-save-source",
      },
      async fetchJobs() {
        throw new Error("API connection failed");
      },
    };

    await scanAndPersistSource(failingConnector);

    expect(getAllJobs()).toHaveLength(0);
  });
});
