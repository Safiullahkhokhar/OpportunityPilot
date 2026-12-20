import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { closeDatabase } from "../../src/database/connection.js";
import { initializeDatabase } from "../../src/database/schema.js";

import {
  registerSource,
  getSourceById,
  getAllSources,
  setSourceEnabled,
  recordSourceScan,
} from "../../src/database/sourceRepository.js";

import type { JobSource } from "../../src/sources/types.js";

describe("Source Repository", () => {
  const sourceId = "source-repository-test";

  const testSource: JobSource = {
    id: sourceId,
    name: "Test Job Source",
    type: "mock",
    enabled: true,
  };

  beforeAll(() => {
    initializeDatabase();
    registerSource(testSource);
  });

  afterAll(() => {
    const { db } = requireDatabase();
    db.prepare("DELETE FROM sources WHERE id = ?").run(sourceId);
    closeDatabase();
  });

  it("should register a new source", () => {
    const source = getSourceById(sourceId);

    expect(source).toBeDefined();
    expect(source?.name).toBe("Test Job Source");
    expect(source?.type).toBe("mock");
    expect(source?.enabled).toBe(true);
  });

  it("should initialize source health correctly", () => {
    const source = getSourceById(sourceId);

    expect(source?.consecutiveFailures).toBe(0);
    expect(source?.lastScannedAt).toBeNull();
    expect(source?.lastSuccessAt).toBeNull();
  });

  it("should retrieve all registered sources", () => {
    const sources = getAllSources();

    expect(sources.some((source) => source.id === sourceId)).toBe(true);
  });

  it("should disable and enable a source", () => {
    expect(setSourceEnabled(sourceId, false)).toBe(true);
    expect(getSourceById(sourceId)?.enabled).toBe(false);

    expect(setSourceEnabled(sourceId, true)).toBe(true);
    expect(getSourceById(sourceId)?.enabled).toBe(true);
  });

  it("should record a successful scan", () => {
    expect(recordSourceScan(sourceId, true)).toBe(true);

    const source = getSourceById(sourceId);

    expect(source?.lastScannedAt).toBeTruthy();
    expect(source?.lastSuccessAt).toBeTruthy();
    expect(source?.consecutiveFailures).toBe(0);
    expect(source?.lastError).toBeNull();
  });

  it("should track consecutive failures", () => {
    recordSourceScan(sourceId, false, "Connection timeout");
    recordSourceScan(sourceId, false, "Server unavailable");

    const source = getSourceById(sourceId);

    expect(source?.consecutiveFailures).toBe(2);
    expect(source?.lastError).toBe("Server unavailable");
  });

  it("should preserve the last successful scan after a failure", () => {
    const previousSuccess = getSourceById(sourceId)?.lastSuccessAt;

    recordSourceScan(sourceId, false, "Temporary error");

    const source = getSourceById(sourceId);

    expect(source?.lastSuccessAt).toBe(previousSuccess);
    expect(source?.consecutiveFailures).toBe(3);
  });

  it("should preserve health history when registering an existing source", () => {
    setSourceEnabled(sourceId, false);

    registerSource({
      ...testSource,
      name: "Updated Test Source",
      enabled: true,
    });

    const source = getSourceById(sourceId);

    expect(source?.name).toBe("Updated Test Source");
    expect(source?.enabled).toBe(false);
    expect(source?.consecutiveFailures).toBe(3);
  });

  it("should return false for an unknown source", () => {
    expect(setSourceEnabled("unknown-source", false)).toBe(false);
    expect(recordSourceScan("unknown-source", true)).toBe(false);
  });
});

// Keeps database access explicit in cleanup.
function requireDatabase() {
  return {
    db: databaseConnection,
  };
}

import { db as databaseConnection } from "../../src/database/connection.js";
