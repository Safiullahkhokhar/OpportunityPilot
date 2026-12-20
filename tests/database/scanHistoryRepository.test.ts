
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { db, closeDatabase } from "../../src/database/connection.js";
import { initializeDatabase } from "../../src/database/schema.js";
import { registerSource } from "../../src/database/sourceRepository.js";

import {
  recordScanHistory,
  getScanHistoryBySource,
  getRecentScanHistory,
} from "../../src/database/scanHistoryRepository.js";

import type { JobSource } from "../../src/sources/types.js";

describe("Scan History Repository", () => {
  const sourceId = "scan-history-test-source";

  const testSource: JobSource = {
    id: sourceId,
    name: "Scan History Test Source",
    type: "mock",
    enabled: true,
  };

  beforeAll(() => {
    initializeDatabase();
    registerSource(testSource);
  });

  beforeEach(() => {
    db.prepare("DELETE FROM scan_history WHERE source_id = ?").run(sourceId);
  });

  afterAll(() => {
    db.prepare("DELETE FROM scan_history WHERE source_id = ?").run(sourceId);
    db.prepare("DELETE FROM sources WHERE id = ?").run(sourceId);
    closeDatabase();
  });

  it("should record a successful scan", () => {
    const id = recordScanHistory({
      sourceId,
      scannedAt: "2026-12-19T10:00:00.000Z",
      completedAt: "2026-12-19T10:00:05.000Z",
      success: true,
      jobsFound: 20,
      jobsValid: 18,
      jobsInvalid: 2,
      duplicatesFound: 3,
      potentialDuplicatesFound: 1,
    });

    expect(id).toBeGreaterThan(0);
  });

  it("should retrieve scan history by source", () => {
    recordScanHistory({
      sourceId,
      scannedAt: "2026-12-19T10:00:00.000Z",
      success: true,
      jobsFound: 10,
      jobsValid: 10,
      jobsInvalid: 0,
      duplicatesFound: 0,
      potentialDuplicatesFound: 0,
    });

    const history = getScanHistoryBySource(sourceId);

    expect(history).toHaveLength(1);
    expect(history[0].sourceId).toBe(sourceId);
    expect(history[0].jobsFound).toBe(10);
    expect(history[0].success).toBe(true);
  });

  it("should record failed scans and their errors", () => {
    recordScanHistory({
      sourceId,
      scannedAt: "2026-12-19T10:00:00.000Z",
      success: false,
      jobsFound: 0,
      jobsValid: 0,
      jobsInvalid: 0,
      duplicatesFound: 0,
      potentialDuplicatesFound: 0,
      error: "Source unavailable",
    });

    const history = getScanHistoryBySource(sourceId);

    expect(history[0].success).toBe(false);
    expect(history[0].error).toBe("Source unavailable");
  });

  it("should return recent scans in descending order", () => {
    recordScanHistory({
      sourceId,
      scannedAt: "2026-12-19T08:00:00.000Z",
      success: true,
      jobsFound: 5,
      jobsValid: 5,
      jobsInvalid: 0,
      duplicatesFound: 0,
      potentialDuplicatesFound: 0,
    });

    recordScanHistory({
      sourceId,
      scannedAt: "2026-12-19T09:00:00.000Z",
      success: true,
      jobsFound: 15,
      jobsValid: 15,
      jobsInvalid: 0,
      duplicatesFound: 0,
      potentialDuplicatesFound: 0,
    });

    const history = getScanHistoryBySource(sourceId);

    expect(history[0].jobsFound).toBe(15);
    expect(history[1].jobsFound).toBe(5);
  });

  it("should respect the recent history limit", () => {
    for (let i = 1; i <= 5; i++) {
      recordScanHistory({
        sourceId,
        scannedAt: `2026-12-19T10:00:0${i}.000Z`,
        success: true,
        jobsFound: i,
        jobsValid: i,
        jobsInvalid: 0,
        duplicatesFound: 0,
        potentialDuplicatesFound: 0,
      });
    }

    const history = getRecentScanHistory(3).filter(
      (entry) => entry.sourceId === sourceId,
    );

    expect(history).toHaveLength(3);
    expect(history[0].jobsFound).toBe(5);
  });

  it("should return an empty array for a source without history", () => {
    expect(getScanHistoryBySource("unknown-source")).toEqual([]);
  });
});
