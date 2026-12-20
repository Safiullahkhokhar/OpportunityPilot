import {
  describe,
  expect,
  it,
} from "vitest";

import {
  mkdtempSync,
  mkdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";

import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  runDeveloperHealthChecks,
} from "../../src/maintenance/developerHealthChecks.js";

describe("Developer health checks", () => {
  let projectRoot: string;

  function createProject() {
    projectRoot = mkdtempSync(
      join(tmpdir(), "opportunitypilot-test-"),
    );

    writeFileSync(
      join(projectRoot, "package.json"),
      JSON.stringify({
        scripts: {
          build: "tsc -p tsconfig.json",
          test: "vitest run",
        },
      }),
    );

    writeFileSync(
      join(projectRoot, "tsconfig.json"),
      JSON.stringify({
        compilerOptions: {
          strict: true,
        },
      }),
    );

    writeFileSync(
      join(projectRoot, "package-lock.json"),
      "{}",
    );

    mkdirSync(join(projectRoot, ".git"));
    mkdirSync(join(projectRoot, ".github", "workflows"), { recursive: true });

    writeFileSync(
      join(projectRoot, "sonar-project.properties"),
      "sonar.projectKey=test-project",
    );
  }

  function cleanupProject() {
    rmSync(projectRoot, {
      recursive: true,
      force: true,
    });
  }

  it("should report all five checks as healthy when configured", () => {
    createProject();

    try {
      const results = runDeveloperHealthChecks(projectRoot);

      expect(results).toHaveLength(5);

      expect(
        results.every((result) => result.status === "healthy"),
      ).toBe(true);
    } finally {
      cleanupProject();
    }
  });

  it("should detect missing npm scripts", () => {
    createProject();

    try {
      writeFileSync(
        join(projectRoot, "package.json"),
        JSON.stringify({
          scripts: {
            build: "tsc",
          },
        }),
      );

      const results = runDeveloperHealthChecks(projectRoot);

      const check = results.find(
        (result) => result.name === "developer-project-scripts",
      );

      expect(check?.status).toBe("warning");
      expect(check?.details?.missingScripts).toEqual(["test"]);
    } finally {
      cleanupProject();
    }
  });

  it("should warn when TypeScript strict mode is disabled", () => {
    createProject();

    try {
      writeFileSync(
        join(projectRoot, "tsconfig.json"),
        JSON.stringify({
          compilerOptions: {
            strict: false,
          },
        }),
      );

      const results = runDeveloperHealthChecks(projectRoot);

      const check = results.find(
        (result) => result.name === "developer-typescript-config",
      );

      expect(check?.status).toBe("warning");
    } finally {
      cleanupProject();
    }
  });

  it("should detect a missing dependency lockfile", () => {
    createProject();

    try {
      rmSync(join(projectRoot, "package-lock.json"));

      const results = runDeveloperHealthChecks(projectRoot);

      const check = results.find(
        (result) => result.name === "developer-dependency-lockfile",
      );

      expect(check?.status).toBe("warning");
    } finally {
      cleanupProject();
    }
  });

  it("should detect missing Git metadata", () => {
    createProject();

    try {
      rmSync(join(projectRoot, ".git"), {
        recursive: true,
        force: true,
      });

      const results = runDeveloperHealthChecks(projectRoot);

      const check = results.find(
        (result) => result.name === "developer-git-repository",
      );

      expect(check?.status).toBe("warning");
    } finally {
      cleanupProject();
    }
  });

  it("should warn when GitHub Actions and SonarQube are not configured", () => {
    createProject();

    try {
      rmSync(join(projectRoot, ".github"), {
        recursive: true,
        force: true,
      });

      rmSync(join(projectRoot, "sonar-project.properties"));

      const results = runDeveloperHealthChecks(projectRoot);

      const check = results.find(
        (result) => result.name === "developer-quality-configuration",
      );

      expect(check?.status).toBe("warning");
      expect(check?.details?.missingConfigurations).toEqual([
        "GitHub Actions",
        "SonarQube",
      ]);
    } finally {
      cleanupProject();
    }
  });
});
