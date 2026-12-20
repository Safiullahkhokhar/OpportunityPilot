
import { describe, expect, it } from "vitest";
import { normalizeJob } from "../../src/sources/normalizer.js";

describe("normalizeJob", () => {
  const source = {
    sourceId: "test-source",
    sourceName: "Test Source",
  };

  it("should normalize a valid raw job", () => {
    const rawJob = {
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
      educationLevel: "Bachelor",
    };

    const result = normalizeJob(rawJob, source);

    expect(result.title).toBe("Junior Python Developer");
    expect(result.company).toBe("Example Tech");
    expect(result.sourceId).toBe("test-source");
    expect(result.country).toBe("Pakistan");
    expect(result.workMode).toBe("remote");
    expect(result.employmentType).toBe("full_time");
    expect(result.requiredSkills).toEqual(["Python", "SQL"]);
    expect(result.educationLevel).toBe("bachelor");
  });

  it("should support alternative source field names", () => {
    const rawJob = {
      job_id: "job-202",
      job_title: "Data Analyst",
      company_name: "Data Company",
      job_description: "Analyze business data.",
      application_url: "https://example.com/jobs/202",
      country: "Pakistan",
    };

    const result = normalizeJob(rawJob, source);

    expect(result.sourceJobId).toBe("job-202");
    expect(result.title).toBe("Data Analyst");
    expect(result.company).toBe("Data Company");
    expect(result.description).toBe("Analyze business data.");
  });

  it("should remove duplicate skills", () => {
    const rawJob = {
      id: "job-303",
      requiredSkills: ["Python", "SQL", "Python", " SQL "],
    };

    const result = normalizeJob(rawJob, source);

    expect(result.requiredSkills).toEqual(["Python", "SQL"]);
  });

  it("should identify remote work correctly", () => {
    const result = normalizeJob(
      { id: "job-404", workMode: "Work from Home" },
      source,
    );

    expect(result.workMode).toBe("remote");
  });

  it("should use unknown when employment type is not recognized", () => {
    const result = normalizeJob(
      { id: "job-505", employmentType: "Something unusual" },
      source,
    );

    expect(result.employmentType).toBe("unknown");
  });

  it("should preserve Worldwide as candidate location, not country", () => {
    const result = normalizeJob(
      {
        id: "remotive-101",
        title: "Remote Python Developer",
        candidate_required_location: "Worldwide",
      },
      source,
    );

    expect(result.candidateLocation).toBe("Worldwide");
    expect(result.country).toBe("Unknown");
  });

  it("should preserve USA Only as candidate location", () => {
    const result = normalizeJob(
      {
        id: "remotive-102",
        candidate_required_location: "USA Only",
      },
      source,
    );

    expect(result.candidateLocation).toBe("USA Only");
    expect(result.country).toBe("Unknown");
  });

  it("should normalize Remotive job_type", () => {
    const result = normalizeJob(
      {
        id: "remotive-103",
        job_type: "full_time",
      },
      source,
    );

    expect(result.employmentType).toBe("full_time");
  });

  it("should normalize Remotive publication_date", () => {
    const result = normalizeJob(
      {
        id: "remotive-104",
        publication_date: "2026-12-18T10:00:00",
      },
      source,
    );

    expect(result.postedAt).toBe("2026-12-18T10:00:00");
  });

  it("should preserve actual country alongside candidate location", () => {
    const result = normalizeJob(
      {
        id: "remotive-105",
        country: "Germany",
        candidate_required_location: "Europe",
      },
      source,
    );

    expect(result.country).toBe("Germany");
    expect(result.candidateLocation).toBe("Europe");
  });

    it("should generate the same fallback ID for repeated scans", () => {
    const rawJob = {
      title: "Junior Python Developer",
      company: "Example Tech",
      applicationUrl: "https://example.com/jobs/python",
      country: "Pakistan",
      city: "Karachi",
    };

    const first = normalizeJob(rawJob, source);
    const second = normalizeJob(rawJob, source);

    expect(first.id).toBe(second.id);
    expect(first.id).toContain("test-source:fallback:");
  });

  it("should generate different fallback IDs for different jobs", () => {
    const first = normalizeJob(
      {
        title: "Python Developer",
        company: "Example Tech",
        applicationUrl: "https://example.com/jobs/python",
      },
      source,
    );

    const second = normalizeJob(
      {
        title: "Data Analyst",
        company: "Example Tech",
        applicationUrl: "https://example.com/jobs/analyst",
      },
      source,
    );

    expect(first.id).not.toBe(second.id);
  });

  it("should preserve external IDs instead of using fallback IDs", () => {
    const result = normalizeJob(
      {
        id: "external-123",
        title: "Python Developer",
      },
      source,
    );

    expect(result.id).toBe("test-source:external-123");
  });

});
