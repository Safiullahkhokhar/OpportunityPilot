
import { describe, expect, it } from "vitest";
import { mockJobSource } from "../../src/sources/mockSource.js";

describe("mockJobSource", () => {
  it("should provide the correct source configuration", () => {
    expect(mockJobSource.source.id).toBe("mock-source");
    expect(mockJobSource.source.enabled).toBe(true);
    expect(mockJobSource.source.type).toBe("mock");
  });

  it("should return three sample job listings", async () => {
    const jobs = await mockJobSource.fetchJobs();

    expect(jobs).toHaveLength(3);
  });

  it("should return jobs with essential fields", async () => {
    const jobs = await mockJobSource.fetchJobs();

    for (const job of jobs) {
      expect(job.id).toBeTruthy();
      expect(job.title).toBeTruthy();
      expect(job.company).toBeTruthy();
      expect(job.description).toBeTruthy();
      expect(job.applicationUrl).toMatch(/^https?:\/\//);
      expect(job.country).toBeTruthy();
    }
  });

  it("should return independent job objects", async () => {
    const firstFetch = await mockJobSource.fetchJobs();
    const secondFetch = await mockJobSource.fetchJobs();

    firstFetch[0].title = "Modified Title";

    expect(secondFetch[0].title).toBe("Junior Python Developer");
  });
});
