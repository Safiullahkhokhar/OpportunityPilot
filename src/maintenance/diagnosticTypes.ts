export type DiagnosticStatus =
  | "passed"
  | "failed"
  | "timed_out"
  | "error";

export interface DiagnosticResult {
  name: string;
  command: string;
  status: DiagnosticStatus;
  exitCode: number | null;
  durationMs: number;
  startedAt: string;
  completedAt: string;
  stdout: string;
  stderr: string;
  message: string;
}

export interface DeveloperDiagnosticReport {
  startedAt: string;
  completedAt: string;
  totalDiagnostics: number;
  passed: number;
  failed: number;
  timedOut: number;
  errors: number;
  diagnostics: DiagnosticResult[];
}
