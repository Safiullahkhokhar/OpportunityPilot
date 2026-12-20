
import { describe, expect, it } from "vitest";

import { checkEligibility } from "../../src/intelligence/eligibility.js";

import type { CandidateProfile } from "../../src/intelligence/candidateProfile.js";
import type { Job } from "../../src/sources/types.js";

const candidate: CandidateProfile = {
  id: "candidate-001",
  displayName: "Test Candidate",

  targetJobTitles: ["Junior Software Engineer"],
  careerLevel: "junior",
  yearsOfExperience: 2,

  skills: ["Python", "SQL", "Machine Learning"],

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

  title: "Junior Software Engineer",
  company: "Example Company",
  description: "A software engineering position.",
  applicationUrl: "https://example.com/jobs/1",

  requiredSkills: ["Python", "SQL"],
  preferredSkills: ["Machine Learning"],

  experienceMinYears: 1,
  experienceMaxYears: 3,
  educationLevel: "bachelor",

  country: "Pakistan",
  candidateLocation: "Pakistan",
  city: "Karachi",

  workMode: "remote",
  employmentType: "full_time",

  firstDiscoveredAt: "2026-12-19T00:00:00.000Z",
  lastCheckedAt: "2026-12-19T00:00:00.000Z",

  isActive: true,
};

describe("checkEligibility", () => {
  it("should mark a candidate eligible when all known requirements match", () => {
    const result = checkEligibility(candidate, job);

    expect(result.status).toBe("eligible");
    expect(result.candidateId).toBe(candidate.id);
    expect(result.jobId).toBe(job.id);
    expect(result.reasons).toHaveLength(0);
    expect(result.warnings).toHaveLength(0);
  });

  it("should reject a candidate with insufficient experience", () => {
    const result = checkEligibility(candidate, {
      ...job,
      experienceMinYears: 5,
    });

    expect(result.status).toBe("ineligible");
    expect(result.reasons).toContain(
      "Job requires at least 5 years of experience, but candidate has 2.",
    );
  });

  it("should reject a candidate with insufficient education", () => {
    const result = checkEligibility(candidate, {
      ...job,
      educationLevel: "master",
    });

    expect(result.status).toBe("ineligible");
    expect(result.reasons).toHaveLength(1);
  });

  it("should reject a candidate when location requirements do not match", () => {
    const result = checkEligibility(candidate, {
      ...job,
      country: "Germany",
      candidateLocation: "Germany",
    });

    expect(result.status).toBe("ineligible");
    expect(result.reasons[0]).toContain("Germany");
  });

  it("should return review when relocation needs verification", () => {
    const result = checkEligibility(
      {
        ...candidate,
        location: {
          ...candidate.location,
          willingToRelocate: true,
        },
      },
      {
        ...job,
        country: "Germany",
        candidateLocation: "Germany",
      },
    );

    expect(result.status).toBe("review");
    expect(result.warnings[0]).toContain("Relocation");
  });

  it("should return review when education information is unknown", () => {
    const result = checkEligibility(candidate, {
      ...job,
      educationLevel: "unknown",
    });

    expect(result.status).toBe("review");
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it("should return review when job work mode is unknown", () => {
    const result = checkEligibility(candidate, {
      ...job,
      workMode: "unknown",
    });

    expect(result.status).toBe("review");
    expect(result.warnings).toContain(
      "Job work mode is not specified.",
    );
  });
});
