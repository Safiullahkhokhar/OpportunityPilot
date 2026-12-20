export type HealthCheckStatus =
  | "healthy"
  | "warning"
  | "critical";

export interface HealthCheckResult {
  name: string;
  status: HealthCheckStatus;
  message: string;
  details?: Record<string, unknown>;
}

export interface MaintenanceReport {
  startedAt: string;
  completedAt: string;
  overallStatus: HealthCheckStatus;
  totalChecks: number;
  healthyChecks: number;
  warningChecks: number;
  criticalChecks: number;
  checks: HealthCheckResult[];
}
