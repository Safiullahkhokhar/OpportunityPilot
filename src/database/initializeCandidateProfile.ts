import {
  getAllCandidateProfiles,
  saveCandidateProfile,
} from "./candidateProfileRepository.js";

import { createDefaultCandidateProfile } from "../intelligence/defaultCandidateProfile.js";

export function initializeDefaultCandidateProfile(): void {
  const existingProfiles = getAllCandidateProfiles();

  if (existingProfiles.length > 0) {
    console.log(
      `Candidate profiles already exist (${existingProfiles.length}). Preserving them.`,
    );
    return;
  }

  const candidate = createDefaultCandidateProfile();

  saveCandidateProfile(candidate);

  console.log("Default candidate profile initialized:", candidate.id);
}
