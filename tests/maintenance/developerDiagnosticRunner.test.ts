import {
  afterEach,
  describe,
  expect,
  it,
} from "vitest";

import {
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";

import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

import {
  runDeveloperDiagnostics,
} from "../../src/maintenance/developerDiagnosticRunner.js";

describe("Developer diagnostic runner", () => {
  let projectRoot: string;

  function createProject(buildScript: string, testScript: string) {
    projectRoot = mkdtempSync(
      join(tmpdir(), "opportunitypilot-diagnostic-"),
    );

    execFileSync("git", ["init"], { cwd: projectRoot });

    writeFileSync(
      join(projectRoot, "package.json"),
      JSON.stringify({
        name: "diagnostic-test-project",
        version: "1.0.0",
        scripts: {
          build: buildScript,
          test: testScript,
        },
      }),
    );
  }

  afterEach(() => {
    if (projectRoot) {
      rmSync(projectRoot, {
        recursive: true,
        force: true,
      });
    }
  });

  it("should pass when build and test commands succeed", async () => {
    createProject(
      "node -e \"console.log('build successful')\"",
      "node -e \"console.log('tests successful')\"",
    );

    const report = await runDeveloperDiagnostics(projectRoot);

    expect(report.totalDiagnostics).toBe(3);
    expect(report.passed).toBe(3);
    expect(report.failed).toBe(0);
    expect(report.timedOut).toBe(0);
    expect(report.errors).toBe(0);
  });

  it("should detect a failed build", async () => {
    createProject(
      "node -e \"process.exit(1)\"",
      "node -e \"console.log('tests successful')\"",
    );

    const report = await runDeveloperDiagnostics(projectRoot);

    expect(report.failed).toBe(1);
    expect(report.passed).toBe(2);

    const build = report.diagnostics.find(
      (item) => item.name === "typescript-build",
    );

    expect(build?.status).toBe("failed");
    expect(build?.exitCode).not.toBe(0);
  });

  it("should capture command output", async () => {
    createProject(
      "node -e \"console.log('BUILD_OUTPUT_MARKER')\"",
      "node -e \"console.log('TEST_OUTPUT_MARKER')\"",
    );

    const report = await runDeveloperDiagnostics(projectRoot);

    expect(report.diagnostics[0].stdout).toContain(
      "BUILD_OUTPUT_MARKER",
    );

    expect(report.diagnostics[1].stdout).toContain(
      "TEST_OUTPUT_MARKER",
    );

    expect(report.diagnostics[2].stdout).toContain(
      "?? package.json",
    );
  });

  it("should include command names and execution metadata", async () => {
    createProject(
      "node -e \"console.log('build')\"",
      "node -e \"console.log('test')\"",
    );

    const report = await runDeveloperDiagnostics(projectRoot);

    for (const diagnostic of report.diagnostics) {
      expect(diagnostic.name).toBeTruthy();
      expect(diagnostic.command).toBeTruthy();
      expect(diagnostic.durationMs).toBeGreaterThanOrEqual(0);
      expect(diagnostic.startedAt).toBeTruthy();
      expect(diagnostic.completedAt).toBeTruthy();
      expect(diagnostic.status).toBe("passed");
    }
  });
});
