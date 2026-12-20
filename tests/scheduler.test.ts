import { describe, expect, it, vi } from "vitest";
import { runScheduler } from "../src/scheduler.js";

describe("Autonomous Scheduler", () => {
  it("runs the first cycle immediately", async () => {
    let currentTime = 0;

    const runCycle = vi.fn().mockResolvedValue(true);

    const result = await runScheduler({
      durationMs: 100,
      intervalMs: 100,
      runCycle,
      now: ()  => currentTime,
      sleep: async (milliseconds) => {
      currentTime += milliseconds;
      },
    });

    expect(runCycle).toHaveBeenCalledTimes(1);
    expect(result.totalCycles).toBe(1);
    expect(result.successfulCycles).toBe(1);
  });

  it("continues after a failed cycle", async () => {
    let currentTime = 0;

    const runCycle = vi.fn()
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);

    const result = await runScheduler({
      durationMs: 200,
      intervalMs: 100,
      runCycle,
      now: () => currentTime,
      sleep: async (milliseconds) => {
        currentTime += milliseconds;
      },
    });

    expect(runCycle).toHaveBeenCalledTimes(2);
    expect(result.failedCycles).toBe(1);
    expect(result.successfulCycles).toBe(1);
  });

  it("stops when the runtime expires", async () => {
    let currentTime = 0;

    const runCycle = vi.fn().mockResolvedValue(true);

    const result = await runScheduler({
      durationMs: 300,
      intervalMs: 100,
      runCycle,
      now: () => currentTime,
      sleep: async (milliseconds) => {
        currentTime += milliseconds;
      },
    });

    expect(runCycle).toHaveBeenCalledTimes(3);
    expect(result.totalCycles).toBe(3);
  });

  it("stops when shutdown is requested", async () => {
    const controller = new AbortController();
    const runCycle = vi.fn().mockResolvedValue(true);

    const result = await runScheduler({
      durationMs: 1000,
      intervalMs: 100,
      runCycle,
      signal: controller.signal,
      sleep: async () => {
        controller.abort();
      },
    });

    expect(runCycle).toHaveBeenCalledTimes(1);
    expect(result.interrupted).toBe(true);
  });

  it("records thrown cycle errors and continues", async () => {
    let currentTime = 0;

    const runCycle = vi.fn()
      .mockRejectedValueOnce(new Error("Test failure"))
      .mockResolvedValueOnce(true);

    const result = await runScheduler({
      durationMs: 200,
      intervalMs: 100,
      runCycle,
      now: () => currentTime,
      sleep: async (milliseconds) => {
        currentTime += milliseconds;
      },
    });

    expect(result.totalCycles).toBe(2);
    expect(result.failedCycles).toBe(1);
    expect(result.successfulCycles).toBe(1);
  });
});
