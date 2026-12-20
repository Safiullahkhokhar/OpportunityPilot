
import { describe, expect, it } from "vitest";

import { matchSkills } from "../../src/intelligence/skillMatcher.js";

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

describe("matchSkills", () => {
  it("should identify matched and missing required skills", () => {
    const result = matchSkills(candidate, job);

    expect(result.matchedRequiredSkills).toEqual([
      "python",
      "sql",
    ]);

    expect(result.missingRequiredSkills).toEqual([
      "excel",
    ]);
  });

  it("should identify matched and missing preferred skills", () => {
    const result = matchSkills(candidate, job);

    expect(result.matchedPreferredSkills).toEqual([
      "power bi",
    ]);

    expect(result.missingPreferredSkills).toEqual([
      "tableau",
    ]);
  });

  it("should calculate required skill match percentage correctly", () => {
    const result = matchSkills(candidate, job);

    expect(result.requiredSkillMatchPercentage).toBe(67);
  });

  it("should calculate preferred skill match percentage correctly", () => {
    const result = matchSkills(candidate, job);

    expect(result.preferredSkillMatchPercentage).toBe(50);
  });

  it("should match skills regardless of letter casing", () => {
    const result = matchSkills(
      {
        ...candidate,
        skills: ["PYTHON", "sQl", "Power BI"],
      },
      job,
    );

    expect(result.matchedRequiredSkills).toEqual([
      "python",
      "sql",
    ]);

    expect(result.matchedPreferredSkills).toEqual([
      "power bi",
    ]);
  });

  it("should ignore duplicate skills", () => {
    const result = matchSkills(
      {
        ...candidate,
        skills: ["Python", "Python", "SQL"],
      },
      {
        ...job,
        requiredSkills: ["Python", "Python", "SQL"],
      },
    );

    expect(result.requiredSkillMatchPercentage).toBe(100);
    expect(result.matchedRequiredSkills).toEqual([
      "python",
      "sql",
    ]);
  });

  it("should return zero when the job has no required or preferred skills", () => {
    const result = matchSkills(candidate, {
      ...job,
      requiredSkills: [],
      preferredSkills: [],
    });

    expect(result.requiredSkillMatchPercentage).toBe(0);
    expect(result.preferredSkillMatchPercentage).toBe(0);
    expect(result.matchedRequiredSkills).toEqual([]);
    expect(result.matchedPreferredSkills).toEqual([]);
  });
});
