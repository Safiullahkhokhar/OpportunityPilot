
import { describe, expect, it } from "vitest";

import { analyzeSkillGaps } from "../../src/intelligence/skillGapAnalyzer.js";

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

describe("analyzeSkillGaps", () => {
  it("should identify matched skills", () => {
    const result = analyzeSkillGaps(candidate, job);

    expect(result.matchedSkills).toEqual([
      "python",
      "sql",
      "power bi",
    ]);
  });

  it("should identify missing required skills", () => {
    const result = analyzeSkillGaps(candidate, job);

    expect(result.missingRequiredSkills).toEqual([
      "excel",
    ]);
  });

  it("should identify missing preferred skills", () => {
    const result = analyzeSkillGaps(candidate, job);

    expect(result.missingPreferredSkills).toEqual([
      "tableau",
    ]);
  });

  it("should assign high priority to missing required skills", () => {
    const result = analyzeSkillGaps(candidate, job);

    expect(result.skillGaps).toContainEqual({
      skill: "excel",
      priority: "high",
      category: "required",
    });
  });

  it("should assign medium priority to missing preferred skills", () => {
    const result = analyzeSkillGaps(candidate, job);

    expect(result.skillGaps).toContainEqual({
      skill: "tableau",
      priority: "medium",
      category: "preferred",
    });
  });

  it("should calculate the total number of missing skills", () => {
    const result = analyzeSkillGaps(candidate, job);

    expect(result.totalMissingSkills).toBe(2);
  });

  it("should return no skill gaps when all skills match", () => {
    const result = analyzeSkillGaps(candidate, {
      ...job,
      requiredSkills: ["Python", "SQL"],
      preferredSkills: ["Power BI"],
    });

    expect(result.skillGaps).toEqual([]);
    expect(result.totalMissingSkills).toBe(0);
  });

  it("should return empty results when the job has no skills", () => {
    const result = analyzeSkillGaps(candidate, {
      ...job,
      requiredSkills: [],
      preferredSkills: [],
    });

    expect(result.matchedSkills).toEqual([]);
    expect(result.skillGaps).toEqual([]);
    expect(result.totalMissingSkills).toBe(0);
  });
});
