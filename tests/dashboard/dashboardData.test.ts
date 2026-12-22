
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
import { saveJobMatch } from "../../src/database/jobMatchRepository.js";
import {
  createCheckpoint,
  updateCheckpoint,
} from "../../src/database/checkpointRepository.js";

import { getDashboardData } from "../../src/dashboard/dashboardData.js";

import type { CandidateProfile } from "../../src/intelligence/candidateProfile.js";
import type { Job } from "../../src/sources/types.js";
import type { JobMatchRecord } from "../../src/database/jobMatchRepository.js";

const candidate: CandidateProfile = {
  id: "dashboard-candidate-001",
  displayName: "Dashboard Test Candidate",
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

function createJob(id: string, deadline?: string): Job {
  return {
    id,
    sourceId: "dashboard-test-source",
    sourceName: "Dashboard Test Source",
    title: `Junior Data Analyst ${id}`,
    company: "Example Company",
    description: "A data analyst position.",
    applicationUrl: `https://example.com/jobs/${id}`,
    requiredSkills: ["Python", "SQL"],
    preferredSkills: ["Power BI"],
    experienceMinYears: 1,
    educationLevel: "bachelor",
    country: "Pakistan",
    candidateLocation: "Pakistan",
    workMode: "remote",
    employmentType: "full_time",
    deadline,
    firstDiscoveredAt: "2026-12-19T00:00:00.000Z",
    lastCheckedAt: "2026-12-19T00:00:00.000Z",
    isActive: true,
  };
}

function createMatch(
  jobId: string,
  overallScore: number,
): JobMatchRecord {
  return {
    candidateId: candidate.id,
    jobId,
    overallScore,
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
      candidateId: candidate.id,
      jobId,
      matchedSkills: ["python", "sql"],
      missingRequiredSkills: [],
      missingPreferredSkills: [],
      skillGaps: [],
      totalMissingSkills: 0,
    },
    evaluatedAt: "2026-12-20T00:00:00.000Z",
  };
}

describe("Dashboard Data", () => {
  beforeEach(() => {
    initializeDatabase();

    db.exec(`
    DELETE FROM checkpoints;
    DELETE FROM job_matches;
    DELETE FROM candidate_profiles;
    DELETE FROM jobs;
    DELETE FROM sources;
  `);
    db.prepare(`
      INSERT INTO sources (id, name, type, enabled)
      VALUES (?, ?, ?, ?)
    `).run(
      "dashboard-test-source",
      "Dashboard Test Source",
      "mock",
      1,
    );

    saveCandidateProfile(candidate);

    const urgentDeadline = new Date(
      Date.now() + 24 * 60 * 60 * 1000,
    ).toISOString();

    const jobs = [
      createJob("dashboard-job-high", urgentDeadline),
      createJob("dashboard-job-watching"),
      createJob("dashboard-job-low"),
    ];

    for (const job of jobs) {
      saveJob(job);
    }

    saveJobMatch(
      createMatch("dashboard-job-high", 90),
    );

    saveJobMatch(
      createMatch("dashboard-job-watching", 75),
    );

    saveJobMatch(
      createMatch("dashboard-job-low", 55),
    );


  });

  afterAll(() => {
    closeDatabase();
  });

  it("should return the candidate profiles", () => {
    const data = getDashboardData();

    expect(data.candidates).toHaveLength(1);
    expect(data.candidates[0].id).toBe(candidate.id);
  });

  it("should select the requested candidate", () => {
    const data = getDashboardData(candidate.id);

    expect(data.selectedCandidate?.id).toBe(candidate.id);
  });

  it("should return matched jobs with their scores", () => {
    const data = getDashboardData(candidate.id);

    expect(data.jobs).toHaveLength(3);

    expect(
      data.jobs.find(
        (job) => job.id === "dashboard-job-high",
      )?.match.overallScore,
    ).toBe(90);
  });

  it("should classify high-fit and worth-watching jobs", () => {
    const data = getDashboardData(candidate.id);

    expect(data.summary.highFitJobs).toBe(1);
    expect(data.summary.worthWatchingJobs).toBe(1);

    expect(
      data.jobs.find(
        (job) => job.id === "dashboard-job-high",
      )?.category,
    ).toBe("high_fit");

    expect(
      data.jobs.find(
        (job) => job.id === "dashboard-job-watching",
      )?.category,
    ).toBe("worth_watching");
  });

  it("should identify jobs with deadlines within 72 hours", () => {
    const data = getDashboardData(candidate.id);

    expect(data.summary.urgentJobs).toBe(1);

    expect(
      data.jobs.find(
        (job) => job.id === "dashboard-job-high",
      )?.isUrgent,
    ).toBe(true);
  });

  it("should handle an empty candidate database", () => {
    db.exec(`
      DELETE FROM job_matches;
      DELETE FROM candidate_profiles;
    `);

    const data = getDashboardData();

    expect(data.selectedCandidate).toBeNull();
    expect(data.summary.totalCandidates).toBe(0);
    expect(data.jobs).toHaveLength(0);
  });
    it("should return all five agent workflows as not_run initially", () => {
    const data = getDashboardData(candidate.id);

    expect(data.agents).toHaveLength(5);

    expect(data.agents.map((agent) => agent.workflowName)).toEqual([
      "job-scanner",
      "job-intelligence",
      "job-maintenance",
      "developer-diagnostics",
      "developer-repair",
    ]);

    expect(
      data.agents.every((agent) => agent.status === "not_run"),
    ).toBe(true);
  });

  it("should return the latest checkpoint for an agent", () => {
    createCheckpoint("scanner-old", "job-scanner");
    updateCheckpoint("scanner-old", {
      status: "completed",
      currentStep: "old-scan",
    });

    createCheckpoint("scanner-new", "job-scanner");
    updateCheckpoint("scanner-new", {
      status: "running",
      currentStep: "fetching-jobs",
    });

    const data = getDashboardData(candidate.id);

    const scanner = data.agents.find(
      (agent) => agent.workflowName === "job-scanner",
    );

    expect(scanner?.status).toBe("running");
    expect(scanner?.currentStep).toBe("fetching-jobs");
  });

  it("should include the error for a failed agent", () => {
    createCheckpoint("maintenance-failed", "job-maintenance");

    updateCheckpoint("maintenance-failed", {
      status: "failed",
      currentStep: "checking-sources",
      error: "Source connection failed",
    });

    const data = getDashboardData(candidate.id);

    const maintenance = data.agents.find(
      (agent) => agent.workflowName === "job-maintenance",
    );

    expect(maintenance?.status).toBe("failed");
    expect(maintenance?.error).toBe("Source connection failed");
  });
});
