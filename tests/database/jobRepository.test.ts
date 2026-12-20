
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db, closeDatabase } from "../../src/database/connection.js";
import { initializeDatabase } from "../../src/database/schema.js";

import {
  saveJob,
  saveJobs,
  getJobById,
  getAllJobs,
} from "../../src/database/jobRepository.js";

import { normalizeJob } from "../../src/sources/normalizer.js";

describe("Job Repository", () => {
  const sourceId = "repository-test-source";


  it("should save and retrieve candidateLocation correctly", () => {
    const job = {
      ...createJob("repo-job-remotive-101"),
      country: "Unknown",
      candidateLocation: "Worldwide",
    };

    saveJob(job);

    const saved = getJobById(job.id);

    expect(saved).toBeDefined();
    expect(saved?.country).toBe("Unknown");
    expect(saved?.candidateLocation).toBe("Worldwide");
  });

  it("should not create duplicate records when the same job is saved repeatedly", () => {
    const job = createJob("repo-job-recovery-101");

    // Simulate the initial scan.
    saveJob(job);

    // Simulate the same scan running again after recovery.
    saveJob(job);

    const rows = db
      .prepare("SELECT COUNT(*) AS count FROM jobs WHERE id = ?")
      .get(job.id) as { count: number };

    expect(rows.count).toBe(1);
    expect(getJobById(job.id)).toBeDefined();
  });

  function createJob(id: string) {
    return normalizeJob(
      {
        id,
        title: "Junior Python Developer",
        company: "Example Technologies",
        description: "Develop Python applications.",
        applicationUrl: `https://example.com/jobs/${id}`,
        country: "Pakistan",
        city: "Karachi",
        requiredSkills: ["Python", "SQL"],
        workMode: "Remote",
        employmentType: "Full-time",
      },
      {
        sourceId,
        sourceName: "Repository Test Source",
      },
    );
  }

  beforeAll(() => {
    initializeDatabase();

    db.prepare(`
      INSERT OR IGNORE INTO sources (id, name, type)
      VALUES (?, ?, ?)
    `).run(sourceId, "Repository Test Source", "mock");
  });

  afterAll(() => {
    db.prepare("DELETE FROM jobs WHERE source_id = ?").run(sourceId);
    db.prepare("DELETE FROM sources WHERE id = ?").run(sourceId);
    closeDatabase();
  });

  it("should save a job successfully", () => {
    const job = createJob("repo-job-101");

    saveJob(job);

    const saved = getJobById(job.id);

    expect(saved).toBeDefined();
    expect(saved?.title).toBe(job.title);
    expect(saved?.company).toBe(job.company);
  });

  it("should retrieve a job with its original fields", () => {
    const job = createJob("repo-job-102");

    saveJob(job);

    const saved = getJobById(job.id);

    expect(saved?.requiredSkills).toEqual(["Python", "SQL"]);
    expect(saved?.workMode).toBe("remote");
    expect(saved?.country).toBe("Pakistan");
  });

  it("should update an existing job without changing its discovery date", () => {
    const job = createJob("repo-job-103");

    saveJob(job);

    const originalDate = job.firstDiscoveredAt;

    const updatedJob = {
      ...job,
      title: "Python Software Developer",
      firstDiscoveredAt: "2099-01-01T00:00:00.000Z",
      lastCheckedAt: "2099-01-02T00:00:00.000Z",
    };

    saveJob(updatedJob);

    const saved = getJobById(job.id);

    expect(saved?.title).toBe("Python Software Developer");
    expect(saved?.firstDiscoveredAt).toBe(originalDate);
  });

it("should save multiple jobs in one transaction", () => {
  const jobs = [
    createJob("repo-job-104"),
    createJob("repo-job-105"),
  ];

  const savedCount = saveJobs(jobs);

  const databaseRows = db
    .prepare("SELECT id FROM jobs WHERE source_id = ?")
    .all(sourceId);

  console.log("Saved count:", savedCount);
  console.log("Database rows:", databaseRows);

  expect(savedCount).toBe(2);
  expect(getJobById(jobs[0].id)).toBeDefined();
  expect(getJobById(jobs[1].id)).toBeDefined();
});

  it("should return all stored jobs", () => {
    const jobs = getAllJobs();

    expect(jobs.length).toBeGreaterThanOrEqual(4);
  });

  it("should return undefined for an unknown job ID", () => {
    expect(getJobById("non-existent-job")).toBeUndefined();
  });

  it("should roll back all writes if a transaction fails", () => {
    const validJob = createJob("repo-job-rollback-101");

    const invalidJob = {
      ...createJob("repo-job-rollback-102"),
      sourceId: "missing-source",
    };

    expect(() => saveJobs([validJob, invalidJob])).toThrow();

    expect(getJobById(validJob.id)).toBeUndefined();
    expect(getJobById(invalidJob.id)).toBeUndefined();
  });
});
