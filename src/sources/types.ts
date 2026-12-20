
export type WorkMode = "remote" | "hybrid" | "onsite" | "unknown";

export type EmploymentType =
  | "full_time"
  | "part_time"
  | "contract"
  | "internship"
  | "temporary"
  | "unknown";

export type EducationLevel =
  | "high_school"
  | "bachelor"
  | "master"
  | "phd"
  | "other"
  | "unknown";

export interface Job {
  id: string;

  // Source information
  sourceId: string;
  sourceName: string;
  sourceJobId?: string;

  // Basic job information
  title: string;
  company: string;
  description: string;
  applicationUrl: string;

  // Requirements
  requiredSkills: string[];
  preferredSkills: string[];
  experienceMinYears?: number;
  experienceMaxYears?: number;
  educationLevel: EducationLevel;

  // Location and employment
  country: string;
  candidateLocation?: string;
  city?: string;
  workMode: WorkMode;
  employmentType: EmploymentType;

  // Compensation
  salaryMin?: number;
  salaryMax?: number;
  salaryCurrency?: string;

  // Dates
  postedAt?: string;
  deadline?: string;
  firstDiscoveredAt: string;
  lastCheckedAt: string;

  // Additional metadata
  isActive: boolean;
  rawData?: Record<string, unknown>;
}

export interface JobSource {
  id: string;
  name: string;
  enabled: boolean;
  type: "api" | "rss" | "website" | "mock";
}

export interface SourceScanResult {
  sourceId: string;
  success: boolean;
  jobsFound: number;
  error?: string;
  scannedAt: string;
}
