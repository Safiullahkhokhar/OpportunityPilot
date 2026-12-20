
import { defineHarness } from "@future-agi/omega-sdk";

async function main() {
  console.log("Starting OpportunityPilot Omega test...");

  const harness = await defineHarness({
    name: "opportunitypilot-test",
    rootDir: ".omega/first-run",
    sandbox: "local",
  }).start();

  try {
    const result = await harness.runGovernedCommand({
      command: process.execPath,
      args: ["-e", "process.exit(0)"],
      label: "opportunitypilot-smoke-test",
    });

    console.log("Omega receipt status:", result.receipt.status);

    if (result.receipt.status !== "passed") {
      process.exitCode = 1;
    }
  } finally {
    await harness.stop();
    console.log("Omega runtime stopped.");
  }
}

main().catch((error) => {

  console.error("Omega integration test failed:", error);
  process.exitCode = 1;
});
