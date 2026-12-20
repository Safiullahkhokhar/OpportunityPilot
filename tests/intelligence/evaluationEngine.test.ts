
import {
  afterAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

import { db, closeDatabase } from "../../src/database/connection.js";
import { initializeDatabase } from "../../src/database/schema.js";

import { saveCandidateProfile } from "../../src/database/candidateProfileRepository.js";
import { saveJob } from "../../src/database/jobRepository.js";
import {
  getJobMatch,
  getJobMatchesByCandidate,
} from "../../src/database/jobMatchRepository.js";

import { evaluateJobForCandidate } from "../../src/intelligence/evaluationEngine.js";

import type { CandidateProfile } from "../../src/intelligence/candidateProfile.js";
import type { Job } from "../../src/sources/types.js";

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

describe("Intelligence Evaluation Engine", () => {
  beforeEach(() => {
    initializeDatabase();

    db.exec(`
      DELETE FROM job_matches;
      DELETE FROM candidate_profiles;
      DELETE FROM jobs;
      DELETE FROM sources;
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

  it("should evaluate a candidate against a job", () => {
    const result = evaluateJobForCandidate(
      "candidate-001",
      "job-001",
    );

    expect(result.status).toBe("evaluated");

    if (result.status !== "evaluated") {
      throw new Error("Expected a successful evaluation.");
    }

    expect(result.match.candidateId).toBe("candidate-001");
    expect(result.match.jobId).toBe("job-001");
    expect(result.match.overallScore).toBeGreaterThan(0);
    expect(result.match.eligibilityStatus).toBe("eligible");
    expect(result.match.skillAnalysis.totalMissingSkills).toBe(2);
  });

  it("should persist the evaluation in the database", () => {
    evaluateJobForCandidate("candidate-001", "job-001");

    const savedMatch = getJobMatch(
      "candidate-001",
      "job-001",
    );

    expect(savedMatch).toBeDefined();
    expect(savedMatch?.overallScore).toBeGreaterThan(0);
    expect(savedMatch?.skillAnalysis.missingRequiredSkills).toContain(
      "excel",
    );
  });

  it("should return not_found when the candidate does not exist", () => {
    const result = evaluateJobForCandidate(
      "missing-candidate",
      "job-001",
    );

    expect(result).toEqual({
      status: "not_found",
      entity: "candidate",
    });
  });

  it("should return not_found when the job does not exist", () => {
    const result = evaluateJobForCandidate(
      "candidate-001",
      "missing-job",
    );

    expect(result).toEqual({
      status: "not_found",
      entity: "job",
    });
  });

  it("should update an existing evaluation instead of creating a duplicate", () => {
    evaluateJobForCandidate("candidate-001", "job-001");

    const original = getJobMatch(
      "candidate-001",
      "job-001",
    );

    evaluateJobForCandidate("candidate-001", "job-001");

    const updated = getJobMatch(
      "candidate-001",
      "job-001",
    );

    expect(updated).toBeDefined();
    expect(getJobMatchesByCandidate("candidate-001")).toHaveLength(1);
    expect(updated?.evaluatedAt).toBeDefined();
    expect(updated?.overallScore).toBe(original?.overallScore);
  });
});
