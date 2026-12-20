import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { runDeveloperDiagnosticsAgent } from "../../src/agents/developerDiagnosticsAgent.js";

vi.mock("../../src/agents/developerDiagnosticsAgent.js", () => ({
  runDeveloperDiagnosticsAgent: vi.fn(),
}));
import { initializeDatabase } from "../../src/database/schema.js";
import { closeDatabase } from "../../src/database/connection.js";
import { startDashboardServer } from "../../src/dashboard/server.js";

import type { Server } from "node:http";

describe("Dashboard HTTP Server", () => {
  let server: Server;
  let baseUrl: string;
  const mockHarness = {} as never;

  beforeAll(async () => {
    initializeDatabase();

    server = startDashboardServer(mockHarness,0);

    await new Promise<void>((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });

    const address = server.address();

    if (!address || typeof address === "string") {
      throw new Error("Could not determine dashboard server port.");
    }

    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) reject(error);
          else resolve();
        });
      });
    }

    closeDatabase();
  });

  it("should serve the dashboard HTML page", async () => {
    const response = await fetch(`${baseUrl}/`);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");

    const html = await response.text();

    expect(html).toContain("OpportunityPilot");
  });

  it("should return dashboard data as JSON", async () => {
    const response = await fetch(
      `${baseUrl}/api/dashboard`,
    );

    expect(response.status).toBe(200);

    expect(response.headers.get("content-type")).toContain(
      "application/json",
    );

    const data = await response.json();

    expect(data).toHaveProperty("summary");
    expect(data).toHaveProperty("candidates");
    expect(data).toHaveProperty("jobs");
    expect(data).toHaveProperty("agents");
    expect(data).toHaveProperty("scanHistory");
    expect(data).toHaveProperty("sources");
  });

  it("should accept a candidate ID query parameter", async () => {
    const response = await fetch(
      `${baseUrl}/api/dashboard?candidateId=missing-candidate`,
    );

    expect(response.status).toBe(200);

    const data = await response.json();

    expect(data.selectedCandidate).toBeNull();
    expect(data.jobs).toEqual([]);
  });

  it("should return 400 for an invalid traversal path", async () => {
    const response = await fetch(
      `${baseUrl}/..%2F..%2Fetc%2Fpasswd`,
    );

    expect([400, 403, 404]).toContain(response.status);
  });

    it("should reject GET requests to developer diagnostics", async () => {
    const response = await fetch(
      `${baseUrl}/api/developer-diagnostics`,
    );

    expect(response.status).toBe(405);

    const data = await response.json();

    expect(data.error).toContain("POST");
    expect(
      response.headers.get("allow"),
    ).toBe("POST");

    expect(
      runDeveloperDiagnosticsAgent,
    ).not.toHaveBeenCalled();
  });

  it("should execute developer diagnostics through POST", async () => {
    vi.mocked(
      runDeveloperDiagnosticsAgent,
    ).mockResolvedValueOnce({
      checkpointId: "diagnostics-test-id",
      record: { status: "stopped" },
      value: { passed: 3 },
    } as never);

    const response = await fetch(
      `${baseUrl}/api/developer-diagnostics`,
      { method: "POST" },
    );

    expect(response.status).toBe(200);

    const data = await response.json();

    expect(data.checkpointId).toBe("diagnostics-test-id");
    expect(data.value.passed).toBe(3);

    expect(
      runDeveloperDiagnosticsAgent,
    ).toHaveBeenCalledWith(mockHarness);
  });
});
