
import {
  afterAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { db, closeDatabase } from "../../src/database/connection.js";
import { initializeDatabase } from "../../src/database/schema.js";
import * as checkpointRepository from "../../src/database/checkpointRepository.js";


import {
  getCheckpointById,
} from "../../src/database/checkpointRepository.js";

import {
  saveCandidateProfile,
} from "../../src/database/candidateProfileRepository.js";

import {
  saveJob,
} from "../../src/database/jobRepository.js";

import {
  getJobMatch,
} from "../../src/database/jobMatchRepository.js";

import {
  runIntelligenceAgent,
} from "../../src/agents/intelligenceAgent.js";

import type {
  CandidateProfile,
} from "../../src/intelligence/candidateProfile.js";

import type {
  Job,
} from "../../src/sources/types.js";

const candidate: CandidateProfile = {
  id: "candidate-001",
  displayName: "Test Candidate",
  targetJobTitles: ["Junior Data Analyst"],
  careerLevel: "junior",
  yearsOfExperience: 2,
  skills: ["Python", "SQL", "Power BI"],

  education: {
    highestLevel: "bachelor",
    fieldOfStudy: "Computer Science",
  },

  location: {
    currentCountry: "Pakistan",
    currentCity: "Karachi",
    eligibleCountries: ["Pakistan"],
    willingToRelocate: false,
  },

  preferredWorkModes: ["remote"],
  preferredEmploymentTypes: ["full_time"],
  minimumMatchScore: 60,

  createdAt: "2026-12-19T00:00:00.000Z",
  updatedAt: "2026-12-19T00:00:00.000Z",
};

const job: Job = {
  id: "job-001",
  sourceId: "test-source",
  sourceName: "Test Source",
  title: "Junior Data Analyst",
  company: "Example Company",
  description: "A data analyst position.",
  applicationUrl: "https://example.com/jobs/1",

  requiredSkills: ["Python", "SQL", "Excel"],
  preferredSkills: ["Power BI", "Tableau"],

  experienceMinYears: 1,
  educationLevel: "bachelor",

  country: "Pakistan",
  candidateLocation: "Pakistan",

  workMode: "remote",
  employmentType: "full_time",

  firstDiscoveredAt: "2026-12-19T00:00:00.000Z",
  lastCheckedAt: "2026-12-19T00:00:00.000Z",

  isActive: true,
};

function createMockHarness() {
  return {
    defineAgentProcess: vi.fn((definition: {
      main: (ctx: {
        processId: string;
        signal: AbortSignal;
        log: (...args: unknown[]) => void;
      }) => Promise<unknown>;
    }) => ({
      start: async () => {
        const value = await definition.main({
          processId: "intelligence-test-process",
          signal: new AbortController().signal,
          log: vi.fn(),
        });

        return {
          record: {
            status: "stopped",
          },
          value,
        };
      },
    })),
  };
}

describe("Intelligence Agent", () => {
  beforeEach(() => {
    initializeDatabase();

    db.exec(`
      DELETE FROM job_matches;
      DELETE FROM candidate_profiles;
      DELETE FROM jobs;
      DELETE FROM sources;
      DELETE FROM checkpoints;
    `);

    db.prepare(`
      INSERT INTO sources (id, name, type, enabled)
      VALUES (?, ?, ?, ?)
    `).run("test-source", "Test Source", "mock", 1);

    saveCandidateProfile(candidate);
    saveJob(job);
  });

  afterAll(() => {
    closeDatabase();
  });

  it("should evaluate candidate-job combinations successfully", async () => {
    const harness = createMockHarness();

    const result = await runIntelligenceAgent(
      harness as never,
    );

    expect(result.record.status).toBe("stopped");

    expect(result.value).toMatchObject({
      totalCandidates: 1,
      totalJobs: 1,
      totalEvaluations: 1,
      successfulEvaluations: 1,
      skippedEvaluations: 0,
      failedEvaluations: 0,
    });

    const savedMatch = getJobMatch(
      "candidate-001",
      "job-001",
    );

    expect(savedMatch).toBeDefined();
    expect(savedMatch?.overallScore).toBeGreaterThan(0);
  });

  it("should create and complete an intelligence checkpoint", async () => {
    const harness = createMockHarness();

    const result = await runIntelligenceAgent(
      harness as never,
    );

    const checkpoint = getCheckpointById(result.checkpointId);

    expect(checkpoint).toBeDefined();
    expect(checkpoint?.workflowName).toBe("job-intelligence");
    expect(checkpoint?.status).toBe("completed");
    expect(checkpoint?.currentStep).toBe("intelligence-completed");

    expect(checkpoint?.state.processId).toBe(
      "intelligence-test-process",
    );
  });

  it("should handle an empty candidate and job database", async () => {
    db.exec(`
      DELETE FROM job_matches;
      DELETE FROM candidate_profiles;
      DELETE FROM jobs;
    `);

    const harness = createMockHarness();

    const result = await runIntelligenceAgent(
      harness as never,
    );

    expect(result.value).toMatchObject({
      totalCandidates: 0,
      totalJobs: 0,
      totalEvaluations: 0,
      successfulEvaluations: 0,
      skippedEvaluations: 0,
      failedEvaluations: 0,
    });
  });

  it("should reuse an existing checkpoint during recovery", async () => {
    const checkpointId = "intelligence-recovery-test";

    db.prepare(`
      INSERT INTO checkpoints (
        id,
        workflow_name,
        status,
        state_json,
        started_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      checkpointId,
      "job-intelligence",
      "running",
      JSON.stringify({
        process: "job-intelligence",
      }),
      new Date().toISOString(),
      new Date().toISOString(),
    );

    const harness = createMockHarness();

    const result = await runIntelligenceAgent(
      harness as never,
      checkpointId,
    );

    expect(result.checkpointId).toBe(checkpointId);

    const checkpoint = getCheckpointById(checkpointId);

    expect(checkpoint?.status).toBe("completed");
    expect(checkpoint?.currentStep).toBe("intelligence-completed");
  });

    it("should preserve the original error when checkpoint failure update throws", async () => {
    const originalUpdateCheckpoint =
      checkpointRepository.updateCheckpoint.bind(checkpointRepository);

    const updateSpy = vi
      .spyOn(checkpointRepository, "updateCheckpoint")
      .mockImplementation((id, updates) => {
        if (updates.status === "failed") {
          throw new Error("Database update failed");
        }

        return originalUpdateCheckpoint(id, updates);
      });

    const harness = {
      defineAgentProcess: vi.fn(() => ({
        start: async () => {
          throw new Error("Intelligence execution crashed");
        },
      })),
    };

    try {
      await expect(
        runIntelligenceAgent(harness as never),
      ).rejects.toThrow("Intelligence execution crashed");

      expect(updateSpy).toHaveBeenCalled();
    } finally {
      updateSpy.mockRestore();
    }
  });
});
