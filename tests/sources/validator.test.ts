
import { describe, expect, it } from "vitest";
import { normalizeJob } from "../../src/sources/normalizer.js";
import { validateJob } from "../../src/sources/validator.js";

describe("validateJob", () => {
  function createValidJob() {
    return normalizeJob(
      {
        id: "job-101",
        title: "Junior Python Developer",
        company: "Example Tech",
        description: "Develop Python applications.",
        applicationUrl: "https://example.com/jobs/101",
        country: "Pakistan",
        city: "Karachi",
        workMode: "Remote",
        employmentType: "Full-time",
        requiredSkills: ["Python", "SQL"],
        postedAt: "2026-12-18",
        deadline: "2027-01-15",
      },
      {
        sourceId: "test-source",
        sourceName: "Test Source",
      },
    );
  }

  it("should accept a valid job", () => {
    const result = validateJob(createValidJob());

    expect(result.isValid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("should reject a job with a missing title", () => {
    const job = createValidJob();
    job.title = "";

    const result = validateJob(job);

    expect(result.isValid).toBe(false);
    expect(result.errors).toContain(
      "Missing or invalid required field: title",
    );
  });

  it("should reject an invalid application URL", () => {
    const job = createValidJob();
    job.applicationUrl = "not-a-valid-url";

    const result = validateJob(job);

    expect(result.isValid).toBe(false);
    expect(result.errors).toContain(
      "Application URL is not a valid URL.",
    );
  });

  it("should reject an experience range where minimum exceeds maximum", () => {
    const job = createValidJob();
    job.experienceMinYears = 5;
    job.experienceMaxYears = 2;

    const result = validateJob(job);

    expect(result.isValid).toBe(false);
    expect(result.errors).toContain(
      "Minimum experience cannot exceed maximum experience.",
    );
  });

  it("should reject a salary range where minimum exceeds maximum", () => {
    const job = createValidJob();
    job.salaryMin = 100000;
    job.salaryMax = 50000;

    const result = validateJob(job);

    expect(result.isValid).toBe(false);
    expect(result.errors).toContain(
      "Minimum salary cannot exceed maximum salary.",
    );
  });

  it("should report warnings for missing optional information", () => {
    const job = createValidJob();
    job.city = undefined;
    job.deadline = undefined;
    job.postedAt = undefined;

    const result = validateJob(job);

    expect(result.isValid).toBe(true);
    expect(result.warnings.length).toBeGreaterThan(0);
  });
});
