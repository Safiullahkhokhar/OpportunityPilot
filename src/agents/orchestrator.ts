
import { defineHarness } from "@future-agi/omega-sdk";

import { mockJobSource } from "../sources/mockSource.js";
import { remotiveJobSource } from "../sources/remotiveSource.js";
import { jobicyJobSource } from "../sources/jobicySource.js";

import { runScannerAgent } from "./scannerAgent.js";
import { runIntelligenceAgent } from "./intelligenceAgent.js";
import { runMaintenanceAgent } from "./maintenanceAgent.js";
import { runDeveloperDiagnosticsAgent } from "./developerDiagnosticsAgent.js";
import { startAutonomousRepair } from "./autonomousRepairAgent.js";

import {
  recoverUnfinishedScannerWorkflows,
  recoverUnfinishedIntelligenceWorkflows,
  recoverUnfinishedMaintenanceWorkflows,
} from "./recoveryManager.js";

type OmegaHarness = Awaited<
  ReturnType<ReturnType<typeof defineHarness>["start"]>
>;

export async function runOpportunityPilot(
  harness: OmegaHarness,
): Promise<boolean> {
  const jobSources = [mockJobSource, remotiveJobSource, jobicyJobSource];

  // 1. Recover or run Scanner.
  console.log("\nChecking unfinished scanner workflows...");
  let scannerRecovery;
  try {
    scannerRecovery = await recoverUnfinishedScannerWorkflows(
      harness,
      jobSources,
    );
  } catch (error) {
    console.error("Scanner recovery crashed:", error);
    return false;
  }
  console.log("Scanner recovery report:", {
    unfinished: scannerRecovery.unfinishedCount,
    recovered: scannerRecovery.recoveredCount,
    failed: scannerRecovery.failedCount,
  });

  let scannerSucceeded = scannerRecovery.failedCount === 0;
  if (scannerRecovery.unfinishedCount === 0) {
    console.log("\nStarting Scanner Agent...");
    let execution;
    try {
      execution = await runScannerAgent(harness, jobSources);
    } catch (error) {
      console.error("Scanner execution crashed:", error);
      return false;
    }
    console.log("Scanner process status:", execution.record.status);
    if (execution.value) {
      console.log(JSON.stringify(execution.value, null, 2));
      if (execution.value.failedSources > 0) {
        scannerSucceeded = false;
      }
    } else {
      scannerSucceeded = false;
    }
    if (execution.record.status !== "stopped") {
      scannerSucceeded = false;
    }
  } else if (
    scannerRecovery.recoveredCount !== scannerRecovery.unfinishedCount
  ) {
    scannerSucceeded = false;
  }

  if (!scannerSucceeded) {
    console.error("Intelligence and Maintenance skipped because Scanner failed.");
    return false;
  }

  // 2. Recover or run Intelligence.
  console.log("\nChecking unfinished intelligence workflows...");
  let intelligenceRecovery;
  try {
    intelligenceRecovery =
      await recoverUnfinishedIntelligenceWorkflows(harness);
  } catch (error) {
    console.error("Intelligence recovery crashed:", error);
    return false;
  }
  console.log("Intelligence recovery report:", {
    unfinished: intelligenceRecovery.unfinishedCount,
    recovered: intelligenceRecovery.recoveredCount,
    failed: intelligenceRecovery.failedCount,
  });

  let intelligenceSucceeded = intelligenceRecovery.failedCount === 0;
  if (intelligenceRecovery.unfinishedCount === 0) {
    console.log("\nStarting Intelligence Agent...");
    let execution;
    try {
      execution = await runIntelligenceAgent(harness);
    } catch (error) {
      console.error("Intelligence execution crashed:", error);
      return false;
    }
    console.log("Intelligence process status:", execution.record.status);
    if (execution.value) {
      console.log(JSON.stringify(execution.value, null, 2));
      if (execution.value.failedEvaluations > 0) {
        intelligenceSucceeded = false;
      }
    } else {
      intelligenceSucceeded = false;
    }
    if (execution.record.status !== "stopped") {
      intelligenceSucceeded = false;
    }
  } else if (
    intelligenceRecovery.recoveredCount !==
    intelligenceRecovery.unfinishedCount
  ) {
    intelligenceSucceeded = false;
  }

  if (!intelligenceSucceeded) {
    console.error("Maintenance skipped because Intelligence failed.");
    return false;
  }

  // 3. Recover or run Maintenance.
  console.log("\nChecking unfinished maintenance workflows...");
  let maintenanceRecovery;
  try {
    maintenanceRecovery =
      await recoverUnfinishedMaintenanceWorkflows(harness);
  } catch (error) {
    console.error("Maintenance recovery crashed:", error);
    return false;
  }
  console.log("Maintenance recovery report:", {
    unfinished: maintenanceRecovery.unfinishedCount,
    recovered: maintenanceRecovery.recoveredCount,
    failed: maintenanceRecovery.failedCount,
  });

  let maintenanceSucceeded = maintenanceRecovery.failedCount === 0;
  if (maintenanceRecovery.unfinishedCount === 0) {
    console.log("\nStarting Maintenance Agent...");
    let execution;
    try {
      execution = await runMaintenanceAgent(harness);
    } catch (error) {
      console.error("Maintenance execution crashed:", error);
      return false;
    }
    console.log("Maintenance process status:", execution.record.status);
    if (execution.value) {
      console.log(JSON.stringify(execution.value, null, 2));
    } else {
      maintenanceSucceeded = false;
    }
    if (execution.record.status !== "stopped") {
      maintenanceSucceeded = false;
    }
  } else if (
    maintenanceRecovery.recoveredCount !==
    maintenanceRecovery.unfinishedCount
  ) {
    maintenanceSucceeded = false;
  }

  // 4. Run Developer Workflow (independently of job-source failures).
  try {
    await runDeveloperWorkflow(harness);
  } catch (error) {
    console.error("Developer workflow crashed:", error);
  }

  return maintenanceSucceeded;
}

export async function runDeveloperWorkflow(
  harness: OmegaHarness,
): Promise<boolean> {
  console.log("\nStarting Developer Workflow...");

  // 1. Diagnostics.
  console.log("Running initial diagnostics...");
  let diagnosticResult = await runDeveloperDiagnosticsAgent(harness);

  if (diagnosticResult.record.status !== "stopped" || !diagnosticResult.value) {
    console.error("Initial diagnostics failed to run.");
    return false;
  }

  const report = diagnosticResult.value;
  if (report.passed === report.totalDiagnostics) {
    console.log("Diagnostics passed.");
    return true;
  }

  // 2. Diagnostics failed, start repair.
  console.log("Diagnostics failed. Starting repair...");

  const failedDiagnostics = report.diagnostics.filter(
    (d) => d.status !== "passed"
  );

  const repairPrompt = [
    "Diagnostics failed. Please analyze the following failures:",
    ...failedDiagnostics.map(
      (d) =>
        `Diagnostic: ${d.name}\nCommand: ${d.command}\nStatus: ${d.status}\nExit Code: ${d.exitCode}\nMessage: ${d.message}\nStderr: ${d.stderr}\nStdout: ${d.stdout}`
    ),
  ].join("\n\n");

  const truncatedRepairPrompt = repairPrompt.length > 12000
    ? repairPrompt.substring(0, 11997) + "..."
    : repairPrompt;

  try {
    await startAutonomousRepair(harness, truncatedRepairPrompt);
  } catch (error) {
    console.error("Autonomous repair execution crashed:", error);
    return false;
  }

  // 3. Verify.
  console.log("Verifying repair...");
  try {
    const verifyResult = await runDeveloperDiagnosticsAgent(harness);

    if (verifyResult.record.status === "stopped" && verifyResult.value) {
      const verifyReport = verifyResult.value;
      const verified = verifyReport.passed === verifyReport.totalDiagnostics;
      if (verified) {
        console.log("Repair verified successfully.");
      } else {
        console.error("Verification failed after repair.");
      }
      return verified;
    }
  } catch (error) {
    console.error("Verification diagnostics crashed:", error);
  }

  return false;
}
