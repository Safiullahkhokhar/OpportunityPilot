
import type { JobSource } from "./types.js";
import type { RawJob } from "./normalizer.js";

export interface JobSourceConnector {
  source: JobSource;
  fetchJobs(): Promise<RawJob[]>;
}

const mockJobs: RawJob[] = [
  {
    id: "mock-101",
    title: "Junior Python Developer",
    company: "Tech Solutions",
    description: "Develop Python applications and REST APIs.",
    applicationUrl: "https://example.com/jobs/mock-101",
    country: "Pakistan",
    city: "Karachi",
    workMode: "Remote",
    employmentType: "Full-time",
    requiredSkills: ["Python", "SQL", "Git"],
    educationLevel: "Bachelor",
    experienceMinYears: 0,
    experienceMaxYears: 2,
  },
  {
    id: "mock-102",
    title: "Data Analyst",
    company: "Analytics Hub",
    description: "Analyze datasets and build business dashboards.",
    applicationUrl: "https://example.com/jobs/mock-102",
    country: "Pakistan",
    city: "Lahore",
    workMode: "Hybrid",
    employmentType: "Full-time",
    requiredSkills: ["SQL", "Excel", "Power BI"],
    educationLevel: "Bachelor",
    experienceMinYears: 0,
    experienceMaxYears: 1,
  },
  {
    id: "mock-103",
    title: "Junior Machine Learning Engineer",
    company: "AI Innovations",
    description: "Build and evaluate machine learning models.",
    applicationUrl: "https://example.com/jobs/mock-103",
    country: "Germany",
    workMode: "Remote",
    employmentType: "Full-time",
    requiredSkills: ["Python", "Machine Learning", "Scikit-learn"],
    educationLevel: "Bachelor",
    experienceMinYears: 1,
    experienceMaxYears: 2,
  },
];

export const mockJobSource: JobSourceConnector = {
  source: {
    id: "mock-source",
    name: "OpportunityPilot Mock Source",
    enabled: true,
    type: "mock",
  },

  async fetchJobs(): Promise<RawJob[]> {
    return mockJobs.map((job) => ({ ...job }));
  },
};
