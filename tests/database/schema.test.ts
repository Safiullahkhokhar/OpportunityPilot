
import { afterAll, describe, expect, it } from "vitest";

import { db, closeDatabase } from "../../src/database/connection.js";
import { initializeDatabase } from "../../src/database/schema.js";

describe("Database schema", () => {
  afterAll(() => {
    closeDatabase();
  });

  it("should initialize the database successfully", () => {
    expect(() => initializeDatabase()).not.toThrow();
  });

  it("should create all six required tables", () => {
    const tables = db
      .prepare(
        `SELECT name FROM sqlite_master
         WHERE type = 'table'
         ORDER BY name`,
      )
      .all() as { name: string }[];

    const tableNames = tables.map((table) => table.name);

    expect(tableNames).toContain("jobs");
    expect(tableNames).toContain("sources");
    expect(tableNames).toContain("scan_history");
    expect(tableNames).toContain("checkpoints");
    expect(tableNames).toContain("candidate_profiles");
    expect(tableNames).toContain("job_matches");
  });

  it("should create the required database indexes", () => {
    const indexes = db
      .prepare(
        `SELECT name FROM sqlite_master
         WHERE type = 'index'`,
      )
      .all() as { name: string }[];

    const indexNames = indexes.map((index) => index.name);

    expect(indexNames).toContain("idx_jobs_source_id");
    expect(indexNames).toContain("idx_jobs_company_title");
    expect(indexNames).toContain("idx_jobs_active");
    expect(indexNames).toContain("idx_scan_history_source");
    expect(indexNames).toContain("idx_job_matches_job");
    expect(indexNames).toContain("idx_checkpoints_status");
  });

  it("should support repeated initialization", () => {
    expect(() => initializeDatabase()).not.toThrow();
    expect(() => initializeDatabase()).not.toThrow();
  });

  it("should enable foreign key constraints", () => {
    const result = db.prepare("PRAGMA foreign_keys").get() as {
      foreign_keys: number;
    };

    expect(result.foreign_keys).toBe(1);
  });
});
