import { defineHarness } from "@future-agi/omega-sdk";

import { initializeDatabase } from "../database/schema.js";
import { closeDatabase } from "../database/connection.js";
import { startDashboardServer } from "./server.js";

async function main(): Promise<void> {
  console.log("======================================");
  console.log("    OPPORTUNITYPILOT DASHBOARD");
  console.log("======================================");

  initializeDatabase();
  console.log("SQLite database initialized.");

  const harness = await defineHarness({
    name: "opportunitypilot",
    rootDir: ".omega/opportunitypilot",
    sandbox: "local",
  }).start();

  console.log("Omega runtime started.");

  const server = startDashboardServer(harness);

  console.log("Dashboard server started.");

  const shutdown = async () => {
    console.log("\nDashboard shutdown requested.");

    server.close(async (error) => {
      if (error) {
        console.error("Dashboard shutdown failed:", error);
        process.exitCode = 1;
      }

      try {
        await harness.stop();
        console.log("Omega runtime stopped.");
      } catch (stopError) {
        console.error("Omega shutdown failed:", stopError);
        process.exitCode = 1;
      } finally {
        closeDatabase();
        console.log("SQLite database closed.");
      }
    });
  };

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

main().catch((error) => {
  console.error("Dashboard preview failed:", error);
  closeDatabase();
  process.exitCode = 1;
});
