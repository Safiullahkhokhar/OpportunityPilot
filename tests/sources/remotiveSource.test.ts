import { afterEach, describe, expect, it, vi } from "vitest";
import { remotiveJobSource } from "../../src/sources/remotiveSource.js";

describe("remotiveJobSource", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("should provide the correct source configuration", () => {
    expect(remotiveJobSource.source.id).toBe("remotive-source");
    expect(remotiveJobSource.source.name).toBe("Remotive");
    expect(remotiveJobSource.source.enabled).toBe(true);
    expect(remotiveJobSource.source.type).toBe("api");
  });

  it("should fetch and map Remotive jobs correctly", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        "job-count": 1,
        jobs: [
          {
            id: 123,
            url: "https://remotive.com/remote-jobs/123",
            title: "Python Developer",
            company_name: "Example Company",
            category: "Software Development",
            job_type: "full_time",
            publication_date: "2026-12-18T10:00:00",
            candidate_required_location: "Worldwide",
            salary: "Not specified",
            description: "<p>Build applications with Python.</p>",
            tags: ["Python", "SQL"],
          },
        ],
      }),
    });

    vi.stubGlobal("fetch", mockFetch);

    const jobs = await remotiveJobSource.fetchJobs();

    expect(mockFetch).toHaveBeenCalledWith(
      "https://remotive.com/api/remote-jobs",
    );

    expect(jobs).toHaveLength(1);

    expect(jobs[0]).toMatchObject({
      id: "123",
      title: "Python Developer",
      company: "Example Company",
      description: "<p>Build applications with Python.</p>",
      applicationUrl: "https://remotive.com/remote-jobs/123",
      candidate_required_location: "Worldwide",
      workMode: "remote",
      job_type: "full_time",
      publication_date: "2026-12-18T10:00:00",
      requiredSkills: ["Python", "SQL"],
      salary: "Not specified",
      category: "Software Development",
    });
  });

  it("should return an empty array when no jobs are available", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        "job-count": 0,
        jobs: [],
      }),
    });

    vi.stubGlobal("fetch", mockFetch);

    const jobs = await remotiveJobSource.fetchJobs();

    expect(jobs).toEqual([]);
  });

  it("should throw an error when the API request fails", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      statusText: "Service Unavailable",
    });

    vi.stubGlobal("fetch", mockFetch);

    await expect(remotiveJobSource.fetchJobs()).rejects.toThrow(
      "Remotive API request failed: 503 Service Unavailable",
    );
  });

  it("should throw an error when the API response has no jobs array", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        "job-count": 0,
      }),
    });

    vi.stubGlobal("fetch", mockFetch);

    await expect(remotiveJobSource.fetchJobs()).rejects.toThrow(
      "Invalid Remotive API response: jobs must be an array.",
    );
  });
});
