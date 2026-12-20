
import type { JobSource } from "./types.js";
import type { RawJob } from "./normalizer.js";
import type { JobSourceConnector } from "./mockSource.js";

const REMOTIVE_API_URL = "https://remotive.com/api/remote-jobs";

interface RemotiveApiJob {
  id: number;
  url: string;
  title: string;
  company_name: string;
  category: string;
  job_type: string;
  publication_date: string;
  candidate_required_location: string;
  salary?: string;
  description: string;
  tags?: string[];
}

interface RemotiveApiResponse {
  "job-count": number;
  jobs: RemotiveApiJob[];
}

export const remotiveJobSource: JobSourceConnector = {
  source: {
    id: "remotive-source",
    name: "Remotive",
    enabled: true,
    type: "api",
  },

  async fetchJobs(): Promise<RawJob[]> {
    const response = await fetch(REMOTIVE_API_URL);

    if (!response.ok) {
      throw new Error(
        `Remotive API request failed: ${response.status} ${response.statusText}`,
      );
    }

    const data = (await response.json()) as RemotiveApiResponse;

    if (!Array.isArray(data.jobs)) {
      throw new Error("Invalid Remotive API response: jobs must be an array.");
    }

    return data.jobs.map((job) => ({
      id: String(job.id),
      title: job.title,
      company: job.company_name,
      description: job.description,
      applicationUrl: job.url,

      candidate_required_location: job.candidate_required_location,

      workMode: "remote",
      job_type: job.job_type,
      publication_date: job.publication_date,

      requiredSkills: job.tags ?? [],

      salary: job.salary,
      category: job.category,
    }));
  },
};
