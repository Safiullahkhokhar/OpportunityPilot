
import { describe, expect, it } from "vitest";

import { calculateMatchScore } from "../../src/intelligence/matchScorer.js";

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

describe("calculateMatchScore", () => {
  it("should calculate the overall match score", () => {
    const result = calculateMatchScore(candidate, job);

    expect(result.overallScore).toBe(73);
    expect(result.candidateId).toBe(candidate.id);
    expect(result.jobId).toBe(job.id);
  });

  it("should calculate the required and preferred skill scores", () => {
    const result = calculateMatchScore(candidate, job);

    expect(result.scoreBreakdown.requiredSkills).toBe(67);
    expect(result.scoreBreakdown.preferredSkills).toBe(50);
  });

  it("should calculate the experience score", () => {
    const result = calculateMatchScore(candidate, job);

    expect(result.scoreBreakdown.experience).toBe(100);
  });

  it("should calculate the education score", () => {
    const result = calculateMatchScore(candidate, job);

    expect(result.scoreBreakdown.education).toBe(100);
  });

  it("should return eligible when all eligibility requirements match", () => {
    const result = calculateMatchScore(candidate, job);

    expect(result.eligibilityStatus).toBe("eligible");
  });

  it("should still calculate a score when the candidate is ineligible", () => {
    const result = calculateMatchScore(candidate, {
      ...job,
      country: "Germany",
      candidateLocation: "Germany",
    });

    expect(result.overallScore).toBeGreaterThan(0);
    expect(result.eligibilityStatus).toBe("ineligible");
  });

  it("should warn when job experience requirements are unknown", () => {
    const result = calculateMatchScore(candidate, {
      ...job,
      experienceMinYears: undefined,
    });

    expect(result.warnings).toContain(
      "Job minimum experience requirement is unknown.",
    );
  });

  it("should handle jobs without required skills", () => {
    const result = calculateMatchScore(candidate, {
      ...job,
      requiredSkills: [],
    });

    expect(result.warnings).toContain(
      "No required skills were provided by the job.",
    );

    expect(result.scoreBreakdown.requiredSkills).toBe(0);
  });
});
