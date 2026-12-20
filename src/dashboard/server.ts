import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname } from "node:path";

import { getDashboardData } from "./dashboardData.js";
import { runDeveloperDiagnosticsAgent } from "../agents/developerDiagnosticsAgent.js";
import type { Server } from "node:http";
import type { defineHarness } from "@future-agi/omega-sdk";
const PORT = Number(process.env.DASHBOARD_PORT ?? 3000);

const PUBLIC_DIR = resolve(process.cwd(), "public");

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
};
type OmegaHarness = Awaited<
  ReturnType<ReturnType<typeof defineHarness>["start"]>
>;

export function startDashboardServer(
   harness: OmegaHarness,
  port = PORT,
){
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(
        request.url ?? "/",
        `http://localhost:${port}`,
      );

    if (url.pathname === "/api/developer-diagnostics") {
      if (request.method !== "POST") {
        response.writeHead(405, {
          "Content-Type": "application/json; charset=utf-8",
          "Allow": "POST",
      });
      response.end(JSON.stringify({
      error: "Method not allowed. Use POST.",
    }));
    return;
  }

    const result = await runDeveloperDiagnosticsAgent(harness);

    response.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    });

    response.end(JSON.stringify(result));
    return;
  }
      if (url.pathname === "/api/dashboard") {
        const candidateId =
          url.searchParams.get("candidateId") ?? undefined;

        const data = getDashboardData(candidateId);

        response.writeHead(200, {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        });

        response.end(JSON.stringify(data));
        return;
      }

      if (url.pathname === "/") {
        const html = await readFile(
          resolve(PUBLIC_DIR, "index.html"),
          "utf-8",
        );

        response.writeHead(200, {
          "Content-Type": MIME_TYPES[".html"],

        });

        response.end(html);
        return;
      }

      const requestedFile = url.pathname.slice(1);

      if (
        !requestedFile ||
        requestedFile.includes("..") ||
        requestedFile.includes("\\")
      ) {
        response.writeHead(400);
        response.end("Invalid path");
        return;
      }

      const filePath = resolve(PUBLIC_DIR, requestedFile);

      if (!filePath.startsWith(`${PUBLIC_DIR}/`)) {
        response.writeHead(403);
        response.end("Forbidden");
        return;
      }

      const content = await readFile(filePath);

      const extension = extname(filePath);

      response.writeHead(200, {
        "Content-Type":
          MIME_TYPES[extension] ?? "application/octet-stream",
      });

      response.end(content);
    } catch (error) {
      if (
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "ENOENT"
      ) {
        response.writeHead(404, {
          "Content-Type": "text/plain; charset=utf-8",
      });
      response.end("Not Found");
      return;
    }
    console.error("Dashboard request failed:", error);

      response.writeHead(500, {
        "Content-Type": "application/json; charset=utf-8",
      });

      response.end(
        JSON.stringify({
          error: "Dashboard request failed",
        }),
      );
    }
  });

  server.listen(port, "127.0.0.1", () => {
    console.log(
      `OpportunityPilot Dashboard: http://localhost:${PORT}`,
    );
  });

  return server;
}
