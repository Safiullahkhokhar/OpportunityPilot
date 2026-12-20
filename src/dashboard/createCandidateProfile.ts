
import { initializeDatabase } from "../database/schema.js";
import { closeDatabase } from "../database/connection.js";
import {
  saveCandidateProfile,
  getCandidateProfileById,
} from "../database/candidateProfileRepository.js";

import type { CandidateProfile } from "../intelligence/candidateProfile.js";

const now = new Date().toISOString();

const candidate: CandidateProfile = {
  id: "safiullah-khokhar",
  displayName: "Safiullah Khokhar",

  targetJobTitles: [
    "Data Analyst",
    "Junior Data Analyst",
    "Python Developer",
    "Junior Python Developer",
    "Junior Machine Learning Engineer",
    "AI Engineer",
  ],

  careerLevel: "junior",
  yearsOfExperience: 2,

  skills: [
    "Python",
    "SQL",
    "Power BI",
    "Excel",
    "Machine Learning",
    "React Native",
  ],

  education: {
    highestLevel: "bachelor",
    fieldOfStudy: "Computer Science",
    institution: "SZABIST University",
    graduationYear: 2025,
  },

  location: {
    currentCountry: "Pakistan",
    currentCity: "Karachi",
    eligibleCountries: ["Pakistan"],
    willingToRelocate: false,
  },

  preferredWorkModes: [
    "remote",
    "hybrid",
    "onsite",
  ],

  preferredEmploymentTypes: [
    "full_time",
    "contract",
    "internship",
  ],

  minimumMatchScore: 60,

  createdAt: now,
  updatedAt: now,
};

function main(): void {
  try {
    initializeDatabase();

    saveCandidateProfile(candidate);

    const saved = getCandidateProfileById(candidate.id);

    if (!saved) {
      throw new Error("Candidate profile could not be verified.");
    }

    console.log("======================================");
    console.log(" CANDIDATE PROFILE CREATED SUCCESSFULLY");
    console.log("======================================");
    console.log("Name:", saved.displayName);
    console.log("Career Level:", saved.careerLevel);
    console.log("Skills:", saved.skills.join(", "));
    console.log("Target Roles:", saved.targetJobTitles.join(", "));
    console.log("Minimum Match Score:", saved.minimumMatchScore);
    console.log("Profile ID:", saved.id);
  } finally {
    closeDatabase();
  }
}

main();
