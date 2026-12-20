import {
  existsSync,
  readFileSync,
} from "node:fs";

import { join } from "node:path";

import type {
  HealthCheckResult,
} from "./types.js";

interface ProjectPackage {
  scripts?: Record<string, string>;
}

function checkProjectScripts(projectRoot: string): HealthCheckResult {
  const packagePath = join(projectRoot, "package.json");

  if (!existsSync(packagePath)) {
    return {
      name: "developer-project-scripts",
      status: "critical",
      message: "package.json is missing.",
    };
  }

  const projectPackage = JSON.parse(
    readFileSync(packagePath, "utf-8"),
  ) as ProjectPackage;

  const requiredScripts = ["build", "test"];

  const missingScripts = requiredScripts.filter(
    (script) => !projectPackage.scripts?.[script],
  );

  return {
    name: "developer-project-scripts",
    status: missingScripts.length > 0 ? "warning" : "healthy",
    message: missingScripts.length > 0
      ? "Some required development scripts are missing."
      : "Build and test scripts are configured.",
    details: { requiredScripts, missingScripts },
  };
}

function checkTypeScriptConfiguration(projectRoot: string): HealthCheckResult {
  const configPath = join(projectRoot, "tsconfig.json");

  if (!existsSync(configPath)) {
    return {
      name: "developer-typescript-config",
      status: "warning",
      message: "TypeScript configuration is missing.",
    };
  }

  const config = JSON.parse(
    readFileSync(configPath, "utf-8"),
  ) as {
    compilerOptions?: { strict?: boolean };
  };

  const strictMode = config.compilerOptions?.strict === true;

  return {
    name: "developer-typescript-config",
    status: strictMode ? "healthy" : "warning",
    message: strictMode
      ? "TypeScript strict mode is enabled."
      : "TypeScript strict mode is not enabled.",
    details: { strictMode },
  };
}

function checkDependencyLockfile(projectRoot: string): HealthCheckResult {
  const lockfileExists = existsSync(
    join(projectRoot, "package-lock.json"),
  );

  return {
    name: "developer-dependency-lockfile",
    status: lockfileExists ? "healthy" : "warning",
    message: lockfileExists
      ? "npm dependency lockfile exists."
      : "npm dependency lockfile is missing.",
    details: {
      lockfile: "package-lock.json",
      exists: lockfileExists,
    },
  };
}

function checkGitRepository(projectRoot: string): HealthCheckResult {
  const gitExists = existsSync(join(projectRoot, ".git"));

  return {
    name: "developer-git-repository",
    status: gitExists ? "healthy" : "warning",
    message: gitExists
      ? "Git repository metadata exists."
      : "Git repository metadata is missing.",
    details: { repositoryInitialized: gitExists },
  };
}

function checkQualityConfiguration(projectRoot: string): HealthCheckResult {
  const githubActionsExists = existsSync(
    join(projectRoot, ".github", "workflows"),
  );

  const sonarConfigExists = existsSync(
    join(projectRoot, "sonar-project.properties"),
  );

  const missingConfigurations: string[] = [];

  if (!githubActionsExists) {
    missingConfigurations.push("GitHub Actions");
  }

  if (!sonarConfigExists) {
    missingConfigurations.push("SonarQube");
  }

  return {
    name: "developer-quality-configuration",
    status: missingConfigurations.length > 0 ? "warning" : "healthy",
    message: missingConfigurations.length > 0
      ? "Some code-quality integrations are not configured."
      : "GitHub Actions and SonarQube configuration exist.",
    details: {
      githubActionsExists,
      sonarConfigExists,
      missingConfigurations,
    },
  };
}

export function runDeveloperHealthChecks(
  projectRoot: string = process.cwd(),
): HealthCheckResult[] {
  const checks = [
    () => checkProjectScripts(projectRoot),
    () => checkTypeScriptConfiguration(projectRoot),
    () => checkDependencyLockfile(projectRoot),
    () => checkGitRepository(projectRoot),
    () => checkQualityConfiguration(projectRoot),
  ];

  return checks.map((run) => {
    try {
      return run();
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      return {
        name: "developer-health-check",
        status: "critical" as const,
        message: `Developer health check failed: ${message}`,
      };
    }
  });
}
