import { afterEach, describe, expect, it, vi } from "vitest";
import { jobicyJobSource } from "../../src/sources/jobicySource.js";

describe("jobicyJobSource", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("should provide the correct source configuration", () => {
    expect(jobicyJobSource.source.id).toBe("jobicy-source");
    expect(jobicyJobSource.source.name).toBe("Jobicy");
    expect(jobicyJobSource.source.enabled).toBe(true);
    expect(jobicyJobSource.source.type).toBe("api");
  });

  it("should fetch and map Jobicy jobs correctly", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        jobs: [
          {
            id: 123,
            url: "https://jobicy.com/jobs/example",
            jobTitle: "Python Developer",
            companyName: "Example Company",
            jobDescription: "Develop Python applications.",
            jobGeo: "Worldwide",
            jobType: ["Full-time"],
            jobIndustry: ["Technology"],
            jobLevel: "Entry-level",
            pubDate: "2026-12-18T10:00:00",
            salaryMin: 30000,
            salaryMax: 50000,
            salaryCurrency: "USD",
          },
        ],
      }),
    });

    vi.stubGlobal("fetch", mockFetch);

    const jobs = await jobicyJobSource.fetchJobs();

    expect(mockFetch).toHaveBeenCalledWith(
      "https://jobicy.com/api/jobs?count=100",
    );

    expect(jobs).toHaveLength(1);

    expect(jobs[0]).toMatchObject({
      id: "123",
      title: "Python Developer",
      company: "Example Company",
      description: "Develop Python applications.",
      applicationUrl: "https://jobicy.com/jobs/example",
      candidate_required_location: "Worldwide",
      workMode: "remote",
      job_type: "Full-time",
      publication_date: "2026-12-18T10:00:00",
      salaryMin: 30000,
      salaryMax: 50000,
      salaryCurrency: "USD",
      category: ["Technology"],
      experienceLevel: "Entry-level",
      sourceListingUrl: "https://jobicy.com/jobs/example",
    });
  });

  it("should return an empty array when no jobs are available", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        jobs: [],
      }),
    });

    vi.stubGlobal("fetch", mockFetch);

    const jobs = await jobicyJobSource.fetchJobs();

    expect(jobs).toEqual([]);
  });

  it("should throw an error when the API request fails", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      statusText: "Service Unavailable",
    });

    vi.stubGlobal("fetch", mockFetch);

    await expect(jobicyJobSource.fetchJobs()).rejects.toThrow(
      "Jobicy API request failed: 503 Service Unavailable",
    );
  });

  it("should throw an error when the API response has no jobs array", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
      }),
    });

    vi.stubGlobal("fetch", mockFetch);

    await expect(jobicyJobSource.fetchJobs()).rejects.toThrow(
      "Invalid Jobicy API response: jobs must be an array.",
    );
  });

  it("should throw an error when the API reports failure", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: false,
        jobs: [],
      }),
    });

    vi.stubGlobal("fetch", mockFetch);

    await expect(jobicyJobSource.fetchJobs()).rejects.toThrow(
      "Jobicy API reported an unsuccessful response.",
    );
  });
});