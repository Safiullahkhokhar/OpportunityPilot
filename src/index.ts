// cd ~/OpportunityPilot && cat > src/index.ts <<'EOF'
import { defineHarness } from "@future-agi/omega-sdk";

import { initializeDatabase } from "./database/schema.js";
import { closeDatabase } from "./database/connection.js";

import { runOpportunityPilot } from "./agents/orchestrator.js";
import { runScheduler } from "./scheduler.js";
import { startDashboardServer } from "./dashboard/server.js";

import { initializeDefaultCandidateProfile } from "./database/initializeCandidateProfile.js";

async function main(): Promise<void> {
  console.log("======================================");
  console.log("       OPPORTUNITYPILOT AI");
  console.log("======================================");

  let harness: Awaited<
    ReturnType<ReturnType<typeof defineHarness>["start"]>
  > | undefined;

  let dashboardServer: ReturnType<
    typeof startDashboardServer
  > | undefined;

  const shutdownController = new AbortController();

  const requestShutdown = () => {
    if (!shutdownController.signal.aborted) {
      console.log("\nGraceful shutdown requested.");
      shutdownController.abort();
    }
  };

  process.once("SIGINT", requestShutdown);
  process.once("SIGTERM", requestShutdown);

  try {
    // 1. Initialize SQLite.
    initializeDatabase();
    initializeDefaultCandidateProfile();
    console.log("SQLite database initialized.");

    // 2. Start the dashboard HTTP server.
    // dashboardServer = startDashboardServer();

    // 2. Start Omega once for the entire session.
    harness = await defineHarness({
      name: "opportunitypilot",
      rootDir: ".omega/opportunitypilot",
      sandbox: "local",
    }).start();

    console.log("Omega runtime started.");
    console.log("Durable runtime:", harness.durable);

    dashboardServer = startDashboardServer(harness);
    console.log("Dashboard server started.");
    // 3. Run the autonomous six-hour scheduler.
    const schedulerResult = await runScheduler({
      durationMs:
        Number(process.env.OPPORTUNITYPILOT_DURATION_MS) ||
          6 * 60 * 60 * 1000,
      intervalMs:
        Number(process.env.OPPORTUNITYPILOT_INTERVAL_MS) ||
          60 * 60 * 1000,
      signal: shutdownController.signal,
      runCycle: () => runOpportunityPilot(harness!),
    });

    console.log("\nOpportunityPilot session report:");
    console.log(JSON.stringify(schedulerResult, null, 2));

    if (schedulerResult.failedCycles > 0) {
      process.exitCode = 1;
    }
  } catch (error) {
    console.error("OpportunityPilot failed:", error);
    process.exitCode = 1;
  } finally {
    process.removeListener("SIGINT", requestShutdown);
    process.removeListener("SIGTERM", requestShutdown);


    // Stop the dashboard server gracefully.
  try {
    if (dashboardServer) {
      await new Promise<void>((resolve, reject) => {
        dashboardServer!.close((error) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      });

      console.log("Dashboard server stopped.");
    }
  } catch (error) {
    console.error("Failed to stop dashboard server:", error);
    process.exitCode = 1;
  }

    // 4. Stop Omega and close SQLite.
    try {
      if (harness) {
        await harness.stop();
        console.log("Omega runtime stopped.");
      }
    } catch (error) {
      console.error("Failed to stop Omega runtime:", error);
      process.exitCode = 1;
    } finally {
      closeDatabase();
      console.log("SQLite database closed.");
    }
  }
}

main().catch((error) => {
  console.error("Fatal application error:", error);
  process.exitCode = 1;
});
// EOF
