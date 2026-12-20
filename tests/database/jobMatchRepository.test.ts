
import {
  afterAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

import { db, closeDatabase } from "../../src/database/connection.js";
import { initializeDatabase } from "../../src/database/schema.js";

import {
  saveJobMatch,
  getJobMatch,
  getJobMatchesByCandidate,
  getJobMatchesByJob,
  deleteJobMatch,
} from "../../src/database/jobMatchRepository.js";

import { saveCandidateProfile } from "../../src/database/candidateProfileRepository.js";
import { saveJob } from "../../src/database/jobRepository.js";

import type { CandidateProfile } from "../../src/intelligence/candidateProfile.js";
import type { Job } from "../../src/sources/types.js";
import type { JobMatchRecord } from "../../src/database/jobMatchRepository.js";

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

const createMatch = (
  overrides: Partial<JobMatchRecord> = {},
): JobMatchRecord => ({
  candidateId: "candidate-001",
  jobId: "job-001",

  overallScore: 85,
  eligibilityStatus: "eligible",

  scoreBreakdown: {
    requiredSkills: 90,
    preferredSkills: 80,
    experience: 100,
    education: 100,
  },

  evaluatedCriteria: [
    "requiredSkills",
    "preferredSkills",
    "experience",
    "education",
  ],

  warnings: [],

  skillAnalysis: {
    candidateId: "candidate-001",
    jobId: "job-001",
    matchedSkills: ["python", "sql", "power bi"],
    missingRequiredSkills: ["excel"],
    missingPreferredSkills: ["tableau"],
    skillGaps: [
      {
        skill: "excel",
        priority: "high",
        category: "required",
      },
      {
        skill: "tableau",
        priority: "medium",
        category: "preferred",
      },
    ],
    totalMissingSkills: 2,
  },

  evaluatedAt: "2026-12-19T00:00:00.000Z",

  ...overrides,
});

describe("Job Match Repository", () => {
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

  it("should save and retrieve a job match", () => {
    const match = createMatch();

    saveJobMatch(match);

    const result = getJobMatch(
      match.candidateId,
      match.jobId,
    );

    expect(result).toEqual(match);
  });

  it("should return undefined for a nonexistent match", () => {
    const result = getJobMatch(
      "missing-candidate",
      "missing-job",
    );

    expect(result).toBeUndefined();
  });

  it("should retrieve matches by candidate", () => {
    saveJobMatch(createMatch());

    const secondJob: Job = {
      ...job,
      id: "job-002",
      title: "Python Developer",
    };

    saveJob(secondJob);

    saveJobMatch(
      createMatch({
        jobId: "job-002",
        overallScore: 75,
      }),
    );

    const results = getJobMatchesByCandidate("candidate-001");

    expect(results).toHaveLength(2);
    expect(results[0].overallScore).toBe(85);
    expect(results[1].overallScore).toBe(75);
  });

  it("should retrieve matches by job", () => {
    saveJobMatch(createMatch());

    const secondCandidate: CandidateProfile = {
      ...candidate,
      id: "candidate-002",
      displayName: "Another Candidate",
    };

    saveCandidateProfile(secondCandidate);

    saveJobMatch(
      createMatch({
        candidateId: "candidate-002",
        overallScore: 70,
      }),
    );

    const results = getJobMatchesByJob("job-001");

    expect(results).toHaveLength(2);
    expect(results[0].overallScore).toBe(85);
    expect(results[1].overallScore).toBe(70);
  });

  it("should update an existing candidate-job match", () => {
    saveJobMatch(createMatch());

    const updated = createMatch({
      overallScore: 95,
      evaluatedAt: "2026-12-20T00:00:00.000Z",
    });

    saveJobMatch(updated);

    const result = getJobMatch(
      "candidate-001",
      "job-001",
    );

    expect(result?.overallScore).toBe(95);
    expect(result?.evaluatedAt).toBe(
      "2026-12-20T00:00:00.000Z",
    );

    expect(getJobMatchesByCandidate("candidate-001")).toHaveLength(1);
  });

  it("should delete a job match", () => {
    saveJobMatch(createMatch());

    const deleted = deleteJobMatch(
      "candidate-001",
      "job-001",
    );

    expect(deleted).toBe(true);

    expect(
      getJobMatch("candidate-001", "job-001"),
    ).toBeUndefined();
  });

  it("should return false when deleting a nonexistent match", () => {
    const deleted = deleteJobMatch(
      "missing-candidate",
      "missing-job",
    );

    expect(deleted).toBe(false);
  });

  it("should reject a match referencing a nonexistent candidate", () => {
    expect(() =>
      saveJobMatch(
        createMatch({
          candidateId: "missing-candidate",
        }),
      ),
    ).toThrow();
  });

  it("should reject a match referencing a nonexistent job", () => {
    expect(() =>
      saveJobMatch(
        createMatch({
          jobId: "missing-job",
        }),
      ),
    ).toThrow();
  });
});
