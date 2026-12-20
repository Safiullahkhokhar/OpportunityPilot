export interface SchedulerOptions {
  durationMs?: number;
  intervalMs?: number;
  signal?: AbortSignal;
  runCycle: () => Promise<boolean>;
  now?: () => number;
  sleep?: (milliseconds: number, signal?: AbortSignal) => Promise<void>;
}

export interface SchedulerResult {
  totalCycles: number;
  successfulCycles: number;
  failedCycles: number;
  interrupted: boolean;
}

function defaultSleep(
  milliseconds: number,
  signal?: AbortSignal,
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("Scheduler sleep aborted."));
      return;
    }

    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, milliseconds);

    const onAbort = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Scheduler sleep aborted."));
    };

    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export async function runScheduler(
  options: SchedulerOptions,
): Promise<SchedulerResult> {
  const durationMs = options.durationMs ?? 6 * 60 * 60 * 1000;
  const intervalMs = options.intervalMs ?? 60 * 60 * 1000;

  const now = options.now ?? Date.now;
  const sleep = options.sleep ?? defaultSleep;
  const signal = options.signal;

  if (!Number.isFinite(durationMs) || durationMs <= 0) {
    throw new Error("Scheduler duration must be a positive number.");
  }

  if (!Number.isFinite(intervalMs) || intervalMs <= 0) {
    throw new Error("Scheduler interval must be a positive number.");
  }

  const deadline = now() + durationMs;

  const result: SchedulerResult = {
    totalCycles: 0,
    successfulCycles: 0,
    failedCycles: 0,
    interrupted: false,
  };

  console.log("Autonomous scheduler started.");
  console.log(`Runtime: ${durationMs / 3600000} hours`);
  console.log(`Interval: ${intervalMs / 60000} minutes`);

  while (now() < deadline && !signal?.aborted) {
    result.totalCycles += 1;

    console.log(`\nStarting scheduled cycle ${result.totalCycles}...`);

    try {
      const succeeded = await options.runCycle();

      if (succeeded) {
        result.successfulCycles += 1;
        console.log(`Cycle ${result.totalCycles} completed successfully.`);
      } else {
        result.failedCycles += 1;
        console.error(`Cycle ${result.totalCycles} completed with failures.`);
      }
    } catch (error) {
      result.failedCycles += 1;

      console.error(
        `Cycle ${result.totalCycles} failed:`,
        error instanceof Error ? error.message : String(error),
      );
    }

    if (signal?.aborted || now() >= deadline) {
      break;
    }

    const remainingMs = deadline - now();
    const waitMs = Math.min(intervalMs, remainingMs);

    console.log(`Next cycle in ${Math.round(waitMs / 60000)} minutes.`);

    try {
      await sleep(waitMs, signal);
    } catch (error) {
      if (signal?.aborted) {
        break;
      }

      throw error;
    }
  }

  result.interrupted = signal?.aborted ?? false;

  console.log("\nAutonomous scheduler stopped.");
  console.log("Final scheduler report:", result);

  return result;
}
