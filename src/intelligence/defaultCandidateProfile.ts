import type { CandidateProfile } from "./candidateProfile.js";

export function createDefaultCandidateProfile(): CandidateProfile {
  const now = new Date().toISOString();

  return {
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
}
