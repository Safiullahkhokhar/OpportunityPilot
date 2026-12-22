import type { RawJob } from "./normalizer.js";
import type { JobSourceConnector } from "./mockSource.js";

const JOBICY_API_URL = "https://jobicy.com/api/jobs?count=100";

interface JobicyApiJob {
  id: number | string;
  url: string;
  jobTitle: string;
  companyName: string;
  jobDescription: string;
  jobGeo?: string;
  jobType?: string[];
  jobIndustry?: string[];
  jobLevel?: string;
  pubDate?: string;
  salaryMin?: number;
  salaryMax?: number;
  salaryCurrency?: string;
}

interface JobicyApiResponse {
  success?: boolean;
  jobs: JobicyApiJob[];
}

export const jobicyJobSource: JobSourceConnector = {
  source: {
    id: "jobicy-source",
    name: "Jobicy",
    enabled: true,
    type: "api",
  },

  async fetchJobs(): Promise<RawJob[]> {
    const response = await fetch(JOBICY_API_URL);

    if (!response.ok) {
      throw new Error(
        `Jobicy API request failed: ${response.status} ${response.statusText}`,
      );
    }

    const data = (await response.json()) as JobicyApiResponse;

    if (data.success === false) {
      throw new Error("Jobicy API reported an unsuccessful response.");
    }

    if (!Array.isArray(data.jobs)) {
      throw new Error("Invalid Jobicy API response: jobs must be an array.");
    }

    return data.jobs.map((job) => ({
      id: String(job.id),
      title: job.jobTitle,
      company: job.companyName,
      description: job.jobDescription,
      applicationUrl: job.url,

      candidate_required_location: job.jobGeo ?? "Unknown",

      workMode: "remote",
      job_type: Array.isArray(job.jobType)
        ? job.jobType.join(", ")
        : job.jobType,

      publication_date: job.pubDate,

      salaryMin: job.salaryMin,
      salaryMax: job.salaryMax,
      salaryCurrency: job.salaryCurrency,

      category: job.jobIndustry,
      experienceLevel: job.jobLevel,
      sourceListingUrl: job.url,
    }));
  },
};
