import { spawn } from "node:child_process";
import { promises as fs } from "node:fs";
import * as path from "node:path";
import * as os from "node:os";

/**
 * Result structure for the Tirion repair run.
 */
export interface TirionRepairResult {
  success: boolean;
  exitCode: number | null;
  message: string;
  output: string;
  error: string;
  timedOut: boolean;
}

/**
 * Runs a Tirion repair task via the CLI.
 * 
 * Requirements:
 * - Uses spawn() for security (no shell interpolation).
 * - Headless build mode, workspace access, shell sandbox enabled.
 * - Enforces timeouts and output limits.
 */
export async function runTirionRepair(
  prompt: string,
  timeoutMs: number = 300_000,
): Promise<TirionRepairResult> {
  const MAX_OUTPUT_LENGTH = 50_000;
  
  // Tirion CLI invocation command
  const tirionPath = process.env.TIRION_CLI_PATH || "tirion";
  const executable = tirionPath;

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "tirion-repair-"));
  const resultFilePath = path.join(tempDir, "result.json");
  
  const args = [
    "--prompt", prompt, 
    "--mode", "build",
    "--access", "workspace",
    "--shell-sandbox", "required",
    "--prompt-permission-mode", "fail-on-ask",
    "--format", "result-json",
    "--result-file", resultFilePath,
    "--timeout", (timeoutMs / 1000).toString()
  ];

  return new Promise((resolve) => {
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let settled = false;

    const child = spawn(executable, args, {
      shell: false,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, NODE_ENV: "production" }
    });

    const timeout = setTimeout(() => {
      timedOut = true;
      // Escalation: SIGTERM then SIGKILL
      child.kill("SIGTERM");
      setTimeout(() => {
        if (!settled) {
          child.kill("SIGKILL");
        }
      }, 5000);
    }, timeoutMs);

    const finish = async (result: TirionRepairResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      
      try {
        await fs.rm(tempDir, { recursive: true, force: true });
      } catch (e) {
        console.error("Failed to clean up temp dir:", e);
      }
      
      resolve(result);
    };

    child.stdout.on("data", (chunk: Buffer) => {
      const remaining = MAX_OUTPUT_LENGTH - stdout.length;
      if (remaining > 0) {
        stdout += chunk.toString().slice(0, remaining);
      }
    });

    child.stderr.on("data", (chunk: Buffer) => {
      const remaining = MAX_OUTPUT_LENGTH - stderr.length;
      if (remaining > 0) {
        stderr += chunk.toString().slice(0, remaining);
      }
    });

    child.on("error", (err) => {
      void finish({
        success: false,
        exitCode: null,
        message: `Failed to spawn Tirion CLI: ${err.message}`,
        output: stdout,
        error: stderr,
        timedOut: false
      });
    });

    child.on("close", async (code) => {
      if (timedOut) {
        return finish({
          success: false,
          exitCode: code,
          message: "Repair process timed out.",
          output: stdout,
          error: stderr,
          timedOut: true
        });
      }

      // Read the structured result from result file
      let parsedResult: any = null;
      try {
        const fileContent = await fs.readFile(resultFilePath, "utf8");
        parsedResult = JSON.parse(fileContent);
      } catch (e) {
        return finish({
          success: false,
          exitCode: code,
          message: "Failed to read or parse result JSON file.",
          output: stdout,
          error: stderr,
          timedOut: false
        });
      }

      // Schema verification: check for structured result
      const success = code === 0 && parsedResult?.outcome?.status === 'completed' && parsedResult?.exit_code === 0 && parsedResult?.exit_classification === 'success';
      
      void finish({
        success,
        exitCode: code,
        message: (parsedResult?.final_text) || (success ? "Repair completed successfully." : (parsedResult?.message || "Repair process failed.")),
        output: stdout,
        error: stderr,
        timedOut: false
      });
    });
  });
}
