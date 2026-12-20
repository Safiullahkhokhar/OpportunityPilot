
import { db } from "./connection.js";
import type { JobSource } from "../sources/types.js";

// Prepare SQL statements when repository functions are called.
function getRegisterSourceStatement() {
  return db.prepare(`
    INSERT INTO sources (id, name, type, enabled)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      type = excluded.type,
      updated_at = CURRENT_TIMESTAMP
  `);
}

function getSourceStatement() {
  return db.prepare(`
    SELECT * FROM sources WHERE id = ?
  `);
}

function getAllSourcesStatement() {
  return db.prepare(`
    SELECT * FROM sources ORDER BY name
  `);
}

function getUpdateEnabledStatement() {
  return db.prepare(`
    UPDATE sources
    SET enabled = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `);
}

function getRecordScanStatement() {
  return db.prepare(`
    UPDATE sources
    SET
      last_scanned_at = ?,
      last_success_at = CASE WHEN ? = 1 THEN ? ELSE last_success_at END,
      consecutive_failures = CASE
        WHEN ? = 1 THEN 0
        ELSE consecutive_failures + 1
      END,
      last_error = ?,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `);
}

export interface SourceRecord extends JobSource {
  lastScannedAt?: string;
  lastSuccessAt?: string;
  consecutiveFailures: number;
  lastError?: string;
}

function deserializeSource(row: Record<string, unknown>): SourceRecord {
  return {
    id: String(row.id),
    name: String(row.name),
    type: row.type as JobSource["type"],
    enabled: Number(row.enabled) === 1,
    lastScannedAt: row.last_scanned_at as string | undefined,
    lastSuccessAt: row.last_success_at as string | undefined,
    consecutiveFailures: Number(row.consecutive_failures),
    lastError: row.last_error as string | undefined,
  };
}

export function registerSource(source: JobSource): void {
  getRegisterSourceStatement().run(
    source.id,
    source.name,
    source.type,
    source.enabled ? 1 : 0,
  );
}

export function getSourceById(id: string): SourceRecord | undefined {
  const row = getSourceStatement().get(id) as
    | Record<string, unknown>
    | undefined;

  return row ? deserializeSource(row) : undefined;
}

export function getAllSources(): SourceRecord[] {
  const rows = getAllSourcesStatement().all() as Record<string, unknown>[];

  return rows.map(deserializeSource);
}

export function setSourceEnabled(id: string, enabled: boolean): boolean {
  const result = getUpdateEnabledStatement().run(enabled ? 1 : 0, id);

  return result.changes > 0;
}

export function recordSourceScan(
  id: string,
  success: boolean,
  error?: string,
): boolean {
  const scannedAt = new Date().toISOString();

  const result = getRecordScanStatement().run(
    scannedAt,
    success ? 1 : 0,
    scannedAt,
    success ? 1 : 0,
    success ? null : (error ?? "Unknown source error"),
    id,
  );

  return result.changes > 0;
}
