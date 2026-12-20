import { spawn } from "node:child_process";

import type {
  DiagnosticResult,
  DeveloperDiagnosticReport,
} from "./diagnosticTypes.js";

interface DiagnosticCommand {
  name: string;
  executable: string;
  args: string[];
  timeoutMs: number;
}

const DIAGNOSTIC_COMMANDS: DiagnosticCommand[] = [
  {
    name: "typescript-build",
    executable: "npm",
    args: ["run", "build"],
    timeoutMs: 120_000,
  },
  {
    name: "automated-tests",
    executable: "npm",
    args: ["test"],
    timeoutMs: 180_000,
  },
  {
    name: "git-working-tree",
    executable: "git",
    args: ["status", "--short", "--branch"],
    timeoutMs: 15_000,
  },
];

const MAX_OUTPUT_LENGTH = 20_000;

function limitOutput(value: string): string {
  if (value.length <= MAX_OUTPUT_LENGTH) {
    return value;
  }

  return (
    value.slice(-MAX_OUTPUT_LENGTH) +
    "\n[Earlier output truncated]"
  );
}

function runCommand(
  command: DiagnosticCommand,
  projectRoot: string,
): Promise<DiagnosticResult> {
  return new Promise((resolve) => {
    const startedAt = new Date().toISOString();
    const startTime = Date.now();

    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let settled = false;

    const child = spawn(
      command.executable,
      command.args,
      {
        cwd: projectRoot,
        shell: false,
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"],
      },
    );

    const timeout = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
    }, command.timeoutMs);

    const forceKill = setTimeout(() => {
      if (!settled && timedOut) {
        child.kill("SIGKILL");
      }
    }, command.timeoutMs + 5_000);

    const finish = (
      status: DiagnosticResult["status"],
      exitCode: number | null,
      message: string,
    ) => {
      if (settled) return;

      settled = true;
      clearTimeout(timeout);
      clearTimeout(forceKill);

      resolve({
        name: command.name,
        command: `${command.executable} ${command.args.join(" ")}`,
        status,
        exitCode,
        durationMs: Date.now() - startTime,
        startedAt,
        completedAt: new Date().toISOString(),
        stdout: limitOutput(stdout),
        stderr: limitOutput(stderr),
        message,
      });
    };

    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });

    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });

    child.on("error", (error) => {
      finish("error", null, error.message);
    });

    child.on("close", (code) => {
      if (timedOut) {
        finish("timed_out", code, "Diagnostic command exceeded its time limit.");
        return;
      }

      if (code === 0) {
        finish("passed", code, "Diagnostic command completed successfully.");
        return;
      }

      finish(
        "failed",
        code,
        `Diagnostic command exited with code ${code}.`,
      );
    });
  });
}

export async function runDeveloperDiagnostics(
  projectRoot: string = process.cwd(),
): Promise<DeveloperDiagnosticReport> {
  const startedAt = new Date().toISOString();
  const diagnostics: DiagnosticResult[] = [];

  for (const command of DIAGNOSTIC_COMMANDS) {
    diagnostics.push(
      await runCommand(command, projectRoot),
    );
  }

  return {
    startedAt,
    completedAt: new Date().toISOString(),
    totalDiagnostics: diagnostics.length,
    passed: diagnostics.filter(
      (item) => item.status === "passed",
    ).length,
    failed: diagnostics.filter(
      (item) => item.status === "failed",
    ).length,
    timedOut: diagnostics.filter(
      (item) => item.status === "timed_out",
    ).length,
    errors: diagnostics.filter(
      (item) => item.status === "error",
    ).length,
    diagnostics,
  };
}
