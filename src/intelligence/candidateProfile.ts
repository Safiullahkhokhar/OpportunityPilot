
import type {
  EducationLevel,
  EmploymentType,
  WorkMode,
} from "../sources/types.js";

/**
 * Available career levels for a candidate.
 */
export type CareerLevel =
  | "entry"
  | "junior"
  | "mid"
  | "senior"
  | "lead";

/**
 * Candidate location and geographical eligibility.
 */
export interface CandidateLocation {
  currentCountry: string;
  currentCity?: string;

  /**
   * Countries where the candidate is legally or practically
   * eligible to work.
   *
   * An empty array means eligibility has not been specified.
   */
  eligibleCountries: string[];

  willingToRelocate: boolean;
}

/**
 * Candidate education information.
 */
export interface CandidateEducation {
  highestLevel: EducationLevel;
  fieldOfStudy?: string;
  institution?: string;
  graduationYear?: number;
}

/**
 * Complete candidate profile used by the intelligence system.
 */
export interface CandidateProfile {
  // Profile identification
  id: string;
  displayName: string;

  // Career information
  targetJobTitles: string[];
  careerLevel: CareerLevel;
  yearsOfExperience: number;

  // Skills
  skills: string[];

  // Education
  education: CandidateEducation;

  // Location preferences
  location: CandidateLocation;

  // Employment preferences
  preferredWorkModes: WorkMode[];
  preferredEmploymentTypes: EmploymentType[];

  // Matching configuration
  minimumMatchScore: number;

  // Profile timestamps
  createdAt: string;
  updatedAt: string;
}
