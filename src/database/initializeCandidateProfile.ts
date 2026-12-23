// cd ~/OpportunityPilot && cat > src/database/initializeCandidateProfile.ts <<'EOF'
import {
  getAllCandidateProfiles,
  saveCandidateProfile,
} from "./candidateProfileRepository.js";

import type { CandidateProfile } from "../intelligence/candidateProfile.js";

export function initializeDefaultCandidateProfile(): void {
  const existingProfiles = getAllCandidateProfiles();

  if (existingProfiles.length > 0) {
    console.log(
      `Candidate profiles already exist (${existingProfiles.length}). Preserving them.`,
    );
    return;
  }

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
    preferredWorkModes: ["remote", "hybrid", "onsite"],
    preferredEmploymentTypes: ["full_time", "contract", "internship"],
    minimumMatchScore: 60,
    createdAt: now,
    updatedAt: now,
  };

  saveCandidateProfile(candidate);

  console.log("Default candidate profile initialized:", candidate.id);
}
// EOF