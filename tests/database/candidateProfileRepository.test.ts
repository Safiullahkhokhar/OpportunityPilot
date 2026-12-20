
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { db, closeDatabase } from "../../src/database/connection.js";
import { initializeDatabase } from "../../src/database/schema.js";

import {
  saveCandidateProfile,
  getCandidateProfileById,
  getAllCandidateProfiles,
  deleteCandidateProfile,
} from "../../src/database/candidateProfileRepository.js";

import type { CandidateProfile } from "../../src/intelligence/candidateProfile.js";

const createProfile = (
  overrides: Partial<CandidateProfile> = {},
): CandidateProfile => ({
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

  ...overrides,
});

describe("Candidate Profile Repository", () => {
  beforeEach(() => {
    initializeDatabase();

    db.exec(`
      DELETE FROM job_matches;
      DELETE FROM candidate_profiles;
    `);
  });

  afterAll(() => {
    closeDatabase();
  });

  it("should save a candidate profile", () => {
    const profile = createProfile();

    expect(() => saveCandidateProfile(profile)).not.toThrow();

    const saved = getCandidateProfileById(profile.id);

    expect(saved).toEqual(profile);
  });

  it("should retrieve a candidate profile by ID", () => {
    const profile = createProfile();

    saveCandidateProfile(profile);

    const result = getCandidateProfileById("candidate-001");

    expect(result?.displayName).toBe("Test Candidate");
    expect(result?.skills).toEqual([
      "Python",
      "SQL",
      "Power BI",
    ]);
  });

  it("should return undefined for a nonexistent profile", () => {
    const result = getCandidateProfileById("missing-profile");

    expect(result).toBeUndefined();
  });

  it("should retrieve all candidate profiles", () => {
    const first = createProfile();

    const second = createProfile({
      id: "candidate-002",
      displayName: "Another Candidate",
    });

    saveCandidateProfile(first);
    saveCandidateProfile(second);

    const profiles = getAllCandidateProfiles();

    expect(profiles).toHaveLength(2);
    expect(profiles.map((profile) => profile.id)).toContain(
      "candidate-001",
    );
    expect(profiles.map((profile) => profile.id)).toContain(
      "candidate-002",
    );
  });

  it("should update an existing candidate profile", () => {
    const original = createProfile();

    saveCandidateProfile(original);

    const updated = createProfile({
      displayName: "Updated Candidate",
      skills: ["Python", "SQL", "Machine Learning"],
      updatedAt: "2026-12-20T00:00:00.000Z",
    });

    saveCandidateProfile(updated);

    const result = getCandidateProfileById(original.id);

    expect(result?.displayName).toBe("Updated Candidate");
    expect(result?.skills).toContain("Machine Learning");
    expect(result?.updatedAt).toBe(
      "2026-12-20T00:00:00.000Z",
    );

    expect(getAllCandidateProfiles()).toHaveLength(1);
  });

  it("should delete a candidate profile", () => {
    const profile = createProfile();

    saveCandidateProfile(profile);

    const deleted = deleteCandidateProfile(profile.id);

    expect(deleted).toBe(true);
    expect(getCandidateProfileById(profile.id)).toBeUndefined();
  });

  it("should return false when deleting a nonexistent profile", () => {
    const deleted = deleteCandidateProfile("missing-profile");

    expect(deleted).toBe(false);
  });
});
