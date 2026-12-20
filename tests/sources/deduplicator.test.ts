
import { describe, expect, it } from "vitest";
import { normalizeJob } from "../../src/sources/normalizer.js";
import { deduplicateJobs } from "../../src/sources/deduplicator.js";
import type { RawJob } from "../../src/sources/normalizer.js";

function createJob(
  overrides: RawJob = {},
  sourceId = "source-a",
) {
  return normalizeJob(
    {
      id: "job-101",
      title: "Junior Python Developer",
      company: "ABC Technologies",
      description: "Develop Python applications.",
      applicationUrl: "https://example.com/jobs/101",
      country: "Pakistan",
      ...overrides,
    },
    {
      sourceId,
      sourceName: sourceId,
    },
  );
}

describe("deduplicateJobs", () => {
  it("should detect duplicate jobs from the same source ID", () => {
    const first = createJob({ id: "job-101" });
    const second = createJob({ id: "job-101" });

    const result = deduplicateJobs([first, second]);

    expect(result.uniqueJobs).toHaveLength(1);
    expect(result.duplicates).toHaveLength(1);
    expect(result.duplicates[0].matchType).toBe("source_job_id");
  });

  it("should detect duplicate application URLs across sources", () => {
    const first = createJob(
      { applicationUrl: "https://example.com/jobs/101" },
      "source-a",
    );

    const second = createJob(
      {
        id: "job-202",
        applicationUrl:
          "https://example.com/jobs/101?utm_source=linkedin#apply",
      },
      "source-b",
    );

    const result = deduplicateJobs([first, second]);

    expect(result.uniqueJobs).toHaveLength(1);
    expect(result.duplicates).toHaveLength(1);
    expect(result.duplicates[0].matchType).toBe("application_url");
  });

  it("should identify potential duplicates by company and title", () => {
    const first = createJob({
      title: "Junior Python Developer",
    });

    const second = createJob(
      {
        id: "job-202",
        title: " JUNIOR Python Developer! ",
        applicationUrl: "https://different.com/jobs/202",
      },
      "source-b",
    );

    const result = deduplicateJobs([first, second]);

    expect(result.uniqueJobs).toHaveLength(2);
    expect(result.potentialDuplicates).toHaveLength(1);
    expect(result.potentialDuplicates[0].matchType).toBe(
      "company_and_title",
    );
  });

  it("should preserve jobs with different companies", () => {
    const first = createJob();

    const second = createJob(
      {
        id: "job-202",
        company: "Different Technologies",
        applicationUrl: "https://different.com/jobs/202",
      },
      "source-b",
    );

    const result = deduplicateJobs([first, second]);

    expect(result.uniqueJobs).toHaveLength(2);
    expect(result.duplicates).toHaveLength(0);
    expect(result.potentialDuplicates).toHaveLength(0);
  });

  it("should preserve unrelated job listings", () => {
    const first = createJob();

    const second = createJob(
      {
        id: "job-202",
        title: "Data Analyst",
        company: "XYZ Analytics",
        applicationUrl: "https://xyz.com/jobs/202",
      },
      "source-b",
    );

    const result = deduplicateJobs([first, second]);

    expect(result.uniqueJobs).toHaveLength(2);
    expect(result.duplicates).toHaveLength(0);
    expect(result.potentialDuplicates).toHaveLength(0);
  });

  it("should return an empty result for an empty input", () => {
    const result = deduplicateJobs([]);

    expect(result.uniqueJobs).toHaveLength(0);
    expect(result.duplicates).toHaveLength(0);
    expect(result.potentialDuplicates).toHaveLength(0);
  });
});
