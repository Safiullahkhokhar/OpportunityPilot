
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

const isTestEnvironment = process.env.VITEST === "true";

const databasePath = isTestEnvironment
  ? ":memory:"
  : resolve(
      process.env.DATABASE_PATH ?? "./data/opportunitypilot.sqlite",
    );

// Create the directory only when using a persistent database.
if (!isTestEnvironment) {
  mkdirSync(dirname(databasePath), { recursive: true });
}

// Open the SQLite database.
export const db = new DatabaseSync(databasePath);

// Enable foreign key constraints.
db.exec("PRAGMA foreign_keys = ON");

// Improve database durability.
db.exec("PRAGMA journal_mode = WAL");
db.exec("PRAGMA synchronous = FULL");

export function closeDatabase(): void {
  if (db.isOpen) {
    db.close();
  }
}
