
import { db } from "./connection.js";
import type { CandidateProfile } from "../intelligence/candidateProfile.js";

function getSaveProfileStatement() {
  return db.prepare(`
    INSERT INTO candidate_profiles (
      id,
      display_name,
      profile_data,
      created_at,
      updated_at
    )
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      display_name = excluded.display_name,
      profile_data = excluded.profile_data,
      updated_at = excluded.updated_at
  `);
}

function getSelectProfileByIdStatement() {
  return db.prepare(`
    SELECT * FROM candidate_profiles
    WHERE id = ?
  `);
}

function getSelectAllProfilesStatement() {
  return db.prepare(`
    SELECT * FROM candidate_profiles
    ORDER BY created_at DESC
  `);
}

function getDeleteProfileStatement() {
  return db.prepare(`
    DELETE FROM candidate_profiles
    WHERE id = ?
  `);
}

export function saveCandidateProfile(
  profile: CandidateProfile,
): void {
  getSaveProfileStatement().run(
    profile.id,
    profile.displayName,
    JSON.stringify(profile),
    profile.createdAt,
    profile.updatedAt,
  );
}

export function getCandidateProfileById(
  id: string,
): CandidateProfile | undefined {
  const row = getSelectProfileByIdStatement().get(id) as
    | Record<string, unknown>
    | undefined;

  if (!row) {
    return undefined;
  }

  return JSON.parse(
    String(row.profile_data),
  ) as CandidateProfile;
}

export function getAllCandidateProfiles(): CandidateProfile[] {
  const rows = getSelectAllProfilesStatement().all() as
    Record<string, unknown>[];

  return rows.map((row) =>
    JSON.parse(String(row.profile_data)) as CandidateProfile,
  );
}

export function deleteCandidateProfile(id: string): boolean {
  const result = getDeleteProfileStatement().run(id);

  return Number(result.changes) > 0;
}
