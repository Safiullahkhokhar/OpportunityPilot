
import {
  afterAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

import {
  db,
  closeDatabase,
} from "../../src/database/connection.js";

import {
  initializeDatabase,
} from "../../src/database/schema.js";

import {
  runHealthChecks,
} from "../../src/maintenance/healthChecks.js";

describe("Maintenance health checks", () => {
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

  it("should report all five checks as healthy on an empty database", () => {
    const results = runHealthChecks();

    expect(results).toHaveLength(5);

    expect(
      results.every((result) => result.status === "healthy"),
    ).toBe(true);
  });

  it("should detect a missing required table", () => {
    db.exec("DROP TABLE job_matches");

    const results = runHealthChecks();

    const schemaCheck = results.find(
      (result) => result.name === "database-schema",
    );

    expect(schemaCheck?.status).toBe("critical");
    expect(schemaCheck?.details?.missingTables).toContain(
      "job_matches",
    );
  });

  it("should report enabled sources with failures as warnings", () => {
    db.prepare(`
      INSERT INTO sources (
        id, name, type, enabled, consecutive_failures, last_error
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      "test-source",
      "Test Source",
      "mock",
      1,
      1,
      "Temporary API error",
    );

    const results = runHealthChecks();

    const sourceCheck = results.find(
      (result) => result.name === "source-health",
    );

    expect(sourceCheck?.status).toBe("warning");
  });

  it("should report repeated source failures as critical", () => {
    db.prepare(`
      INSERT INTO sources (
        id, name, type, enabled, consecutive_failures, last_error
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      "failed-source",
      "Failed Source",
      "mock",
      1,
      3,
      "Repeated API errors",
    );

    const results = runHealthChecks();

    const sourceCheck = results.find(
      (result) => result.name === "source-health",
    );

    expect(sourceCheck?.status).toBe("critical");
  });

  it("should report unfinished workflows as warnings", () => {
    db.prepare(`
      INSERT INTO checkpoints (
        id, workflow_name, status, state_json, started_at, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      "unfinished-checkpoint",
      "job-scanner",
      "running",
      "{}",
      new Date().toISOString(),
      new Date().toISOString(),
    );

    const results = runHealthChecks();

    const workflowCheck = results.find(
      (result) => result.name === "workflow-health",
    );

    expect(workflowCheck?.status).toBe("warning");
  });

  it("should report failed workflows as critical", () => {
    db.prepare(`
      INSERT INTO checkpoints (
        id, workflow_name, status, state_json,
        started_at, updated_at, error
      )
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      "failed-checkpoint",
      "job-intelligence",
      "failed",
      "{}",
      new Date().toISOString(),
      new Date().toISOString(),
      "Test failure",
    );

    const results = runHealthChecks();

    const workflowCheck = results.find(
      (result) => result.name === "workflow-health",
    );

    expect(workflowCheck?.status).toBe("critical");
  });

  it("should return candidate, job, and match counts", () => {
    const results = runHealthChecks();

    const intelligenceCheck = results.find(
      (result) => result.name === "intelligence-data",
    );

    expect(intelligenceCheck?.details).toEqual({
      candidates: 0,
      jobs: 0,
      matches: 0,
    });
  });
});
