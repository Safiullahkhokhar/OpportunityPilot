
import { db } from "./connection.js";

export interface ScanHistoryRecord {
  sourceId: string;
  scannedAt: string;
  completedAt?: string;
  success: boolean;
  jobsFound: number;
  jobsValid: number;
  jobsInvalid: number;
  duplicatesFound: number;
  potentialDuplicatesFound: number;
  error?: string;
}

export interface ScanHistoryEntry extends ScanHistoryRecord {
  id: number;
}

export function recordScanHistory(
  record: ScanHistoryRecord,
): number {
  const statement = db.prepare(`
    INSERT INTO scan_history (
      source_id,
      scanned_at,
      completed_at,
      success,
      jobs_found,
      jobs_valid,
      jobs_invalid,
      duplicates_found,
      potential_duplicates_found,
      error
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const result = statement.run(
    record.sourceId,
    record.scannedAt,
    record.completedAt ?? null,
    record.success ? 1 : 0,
    record.jobsFound,
    record.jobsValid,
    record.jobsInvalid,
    record.duplicatesFound,
    record.potentialDuplicatesFound,
    record.error ?? null,
  );

  return Number(result.lastInsertRowid);
}

export function getScanHistoryBySource(
  sourceId: string,
): ScanHistoryEntry[] {
  const statement = db.prepare(`
    SELECT * FROM scan_history
    WHERE source_id = ?
    ORDER BY scanned_at DESC
  `);

  const rows = statement.all(sourceId) as Record<string, unknown>[];

  return rows.map((row) => ({
    id: Number(row.id),
    sourceId: String(row.source_id),
    scannedAt: String(row.scanned_at),
    completedAt: row.completed_at as string | undefined,
    success: Number(row.success) === 1,
    jobsFound: Number(row.jobs_found),
    jobsValid: Number(row.jobs_valid),
    jobsInvalid: Number(row.jobs_invalid),
    duplicatesFound: Number(row.duplicates_found),
    potentialDuplicatesFound: Number(row.potential_duplicates_found),
    error: row.error as string | undefined,
  }));
}

export function getRecentScanHistory(
  limit = 20,
): ScanHistoryEntry[] {
  const statement = db.prepare(`
    SELECT * FROM scan_history
    ORDER BY scanned_at DESC
    LIMIT ?
  `);

  const rows = statement.all(limit) as Record<string, unknown>[];

  return rows.map((row) => ({
    id: Number(row.id),
    sourceId: String(row.source_id),
    scannedAt: String(row.scanned_at),
    completedAt: row.completed_at as string | undefined,
    success: Number(row.success) === 1,
    jobsFound: Number(row.jobs_found),
    jobsValid: Number(row.jobs_valid),
    jobsInvalid: Number(row.jobs_invalid),
    duplicatesFound: Number(row.duplicates_found),
    potentialDuplicatesFound: Number(row.potential_duplicates_found),
    error: row.error as string | undefined,
  }));
}
