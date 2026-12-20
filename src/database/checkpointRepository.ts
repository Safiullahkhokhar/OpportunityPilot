
import { db } from "./connection.js";

export type CheckpointStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed";

export interface CheckpointRecord {
  id: string;
  workflowName: string;
  status: CheckpointStatus;
  currentStep?: string;
  state: Record<string, unknown>;
  startedAt: string;
  updatedAt: string;
  completedAt?: string;
  error?: string;
}

function getCreateCheckpointStatement() {
  return db.prepare(`
    INSERT INTO checkpoints (
      id,
      workflow_name,
      status,
      current_step,
      state_json,
      started_at,
      updated_at,
      completed_at,
      error
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
}

function getUpdateCheckpointStatement() {
  return db.prepare(`
    UPDATE checkpoints
    SET
      status = ?,
      current_step = ?,
      state_json = ?,
      updated_at = ?,
      completed_at = ?,
      error = ?
    WHERE id = ?
  `);
}

function getCheckpointByIdStatement() {
  return db.prepare(`
    SELECT * FROM checkpoints WHERE id = ?
  `);
}

function getActiveCheckpointsStatement() {
  return db.prepare(`
    SELECT * FROM checkpoints
    WHERE status IN ('pending', 'running')
    ORDER BY updated_at ASC
  `);
}

function getRecentCheckpointsStatement() {
  return db.prepare(`
    SELECT * FROM checkpoints
    ORDER BY started_at DESC
    LIMIT ?
  `);
}

function deserializeCheckpoint(
  row: Record<string, unknown>,
): CheckpointRecord {
  return {
    id: String(row.id),
    workflowName: String(row.workflow_name),
    status: row.status as CheckpointStatus,
    currentStep: row.current_step as string | undefined,
    state: JSON.parse(String(row.state_json)) as Record<string, unknown>,
    startedAt: String(row.started_at),
    updatedAt: String(row.updated_at),
    completedAt: row.completed_at as string | undefined,
    error: row.error as string | undefined,
  };
}

export function createCheckpoint(
  id: string,
  workflowName: string,
  initialState: Record<string, unknown> = {},
): void {
  const now = new Date().toISOString();

  getCreateCheckpointStatement().run(
    id,
    workflowName,
    "pending",
    null,
    JSON.stringify(initialState),
    now,
    now,
    null,
    null,
  );
}


export function updateCheckpoint(
  id: string,
  updates: {
    status?: CheckpointStatus;
    currentStep?: string;
    state?: Record<string, unknown>;
    error?: string;
  },
): boolean {
  const existing = getCheckpointById(id);

  if (!existing) {
    return false;
  }

  const now = new Date().toISOString();

  const status = updates.status ?? existing.status;
  const currentStep = updates.currentStep ?? existing.currentStep;
  const state = updates.state ?? existing.state;

  const completedAt =
    status === "completed" ? now : existing.completedAt;

  const error =
    updates.error !== undefined
      ? updates.error
      : status === "failed"
        ? existing.error
        : null;

  const result = getUpdateCheckpointStatement().run(
    status,
    currentStep ?? null,
    JSON.stringify(state),
    now,
    completedAt ?? null,
    error ?? null,
    id,
  );

  return result.changes > 0;
}


export function getCheckpointById(
  id: string,
): CheckpointRecord | undefined {
  const row = getCheckpointByIdStatement().get(id) as
    | Record<string, unknown>
    | undefined;

  return row ? deserializeCheckpoint(row) : undefined;
}

export function getActiveCheckpoints(): CheckpointRecord[] {
  const rows = getActiveCheckpointsStatement().all() as
    Record<string, unknown>[];

  return rows.map(deserializeCheckpoint);
}
export function getActiveCheckpointsByWorkflow(
  workflowName: string,
): CheckpointRecord[] {
  const rows = db.prepare(`
    SELECT *
    FROM checkpoints
    WHERE status IN ('pending', 'running')
      AND workflow_name = ?
    ORDER BY updated_at ASC
  `).all(workflowName) as Record<string, unknown>[];

  return rows.map(deserializeCheckpoint);
}

export function getRecentCheckpoints(
  limit = 20,
): CheckpointRecord[] {
  const rows = getRecentCheckpointsStatement().all(limit) as
    Record<string, unknown>[];

  return rows.map(deserializeCheckpoint);
}
export function getLatestCheckpointByWorkflow(
  workflowName: string,
): CheckpointRecord | undefined {
  const row = db.prepare(`
    SELECT *
    FROM checkpoints
    WHERE workflow_name = ?
    ORDER BY started_at DESC, rowid DESC
    LIMIT 1
  `).get(workflowName) as Record<string, unknown> | undefined;

  return row ? deserializeCheckpoint(row) : undefined;
}
