
import { describe, expect, it } from "vitest";

import { scanSource } from "../../src/sources/scanner.js";
import { mockJobSource } from "../../src/sources/mockSource.js";

describe("scanSource", () => {
  it("should successfully scan the mock source", async () => {
    const result = await scanSource(mockJobSource);

    expect(result.sourceId).toBe("mock-source");
    expect(result.jobsFetched).toBe(3);
    expect(result.jobsValid).toBe(3);
    expect(result.jobsInvalid).toBe(0);
  });

  it("should return normalized jobs", async () => {
    const result = await scanSource(mockJobSource);

    expect(result.jobs).toHaveLength(3);

    for (const job of result.jobs) {
      expect(job.id).toBeTruthy();
      expect(job.sourceName).toBe("OpportunityPilot Mock Source");
      expect(job.isActive).toBe(true);
    }
  });

  it("should report no duplicates in the mock dataset", async () => {
    const result = await scanSource(mockJobSource);

    expect(result.duplicatesFound).toBe(0);
    expect(result.potentialDuplicatesFound).toBe(0);
  });

  it("should include a valid scan timestamp", async () => {
    const result = await scanSource(mockJobSource);

    expect(Number.isNaN(Date.parse(result.scannedAt))).toBe(false);
  });
});
