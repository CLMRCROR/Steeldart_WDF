import Dexie, { type EntityTable } from 'dexie';
import { createGames, emptySide, matchTotals } from './domain/rules';
import type { Match, MatchStatus, Player, Team } from './domain/types';

// Database locale (IndexedDB) sul dispositivo: l'app funziona interamente offline.
export const db = new Dexie('steeldart-wdf') as Dexie & {
  teams: EntityTable<Team, 'id'>;
  players: EntityTable<Player, 'id'>;
  matches: EntityTable<Match, 'id'>;
};

db.version(1).stores({
  teams: 'id, name, updatedAt',
  players: 'id, teamId, name, updatedAt',
  matches: 'id, data, updatedAt, status',
});

export const uid = () => crypto.randomUUID();
const now = () => Date.now();

// ---------------------------------------------------------------- squadre

export async function saveTeam(team: Partial<Team> & { name: string }): Promise<string> {
  const id = team.id ?? uid();
  await db.teams.put({ id, name: team.name.trim(), updatedAt: now() });
  return id;
}

export async function deleteTeam(id: string) {
  await db.transaction('rw', db.teams, db.players, async () => {
    await db.teams.update(id, { deleted: true, updatedAt: now() });
    await db.players.where('teamId').equals(id).modify({ deleted: true, updatedAt: now() });
  });
}

export async function savePlayer(p: Partial<Player> & { teamId: string; name: string }): Promise<string> {
  const id = p.id ?? uid();
  await db.players.put({ id, teamId: p.teamId, name: p.name.trim(), cardNo: p.cardNo?.trim() || undefined, updatedAt: now() });
  return id;
}

export async function deletePlayer(id: string) {
  await db.players.update(id, { deleted: true, updatedAt: now() });
}

// ---------------------------------------------------------------- partite

export async function createMatch(): Promise<string> {
  const t = now();
  const m: Match = {
    id: uid(),
    createdAt: t,
    updatedAt: t,
    faseRegionale: '',
    girone: '',
    data: new Date().toISOString().slice(0, 10),
    giornata: '',
    A: emptySide(),
    B: emptySide(),
    games: createGames(),
    status: 'formazioni',
  };
  await db.matches.add(m);
  return m.id;
}

export function computeStatus(m: Match): MatchStatus {
  const t = matchTotals(m);
  if (t.complete) return 'conclusa';
  if (t.singoli.played + t.doppi.played + t.team.played > 0) return 'in_corso';
  return 'formazioni';
}

export async function saveMatch(m: Match) {
  const updated = { ...m, updatedAt: now() };
  updated.status = computeStatus(updated);
  await db.matches.put(updated);
}

export async function deleteMatch(id: string) {
  await db.matches.update(id, { deleted: true, updatedAt: now() });
}

// ---------------------------------------------------------------- backup

export interface Backup {
  app: 'steeldart-wdf';
  version: 1;
  exportedAt: string;
  teams: Team[];
  players: Player[];
  matches: Match[];
}

export async function exportBackup(): Promise<Backup> {
  return {
    app: 'steeldart-wdf',
    version: 1,
    exportedAt: new Date().toISOString(),
    teams: await db.teams.toArray(),
    players: await db.players.toArray(),
    matches: await db.matches.toArray(),
  };
}

/** Importa un backup: per ogni record vince la versione modificata più di recente. */
export async function importBackup(data: Backup): Promise<number> {
  if (data?.app !== 'steeldart-wdf') throw new Error('File di backup non valido');
  let changed = 0;
  await db.transaction('rw', db.teams, db.players, db.matches, async () => {
    for (const [table, rows] of [
      [db.teams, data.teams],
      [db.players, data.players],
      [db.matches, data.matches],
    ] as const) {
      for (const row of rows ?? []) {
        const existing = await (table as Dexie.Table<{ id: string; updatedAt: number }, string>).get(row.id);
        if (!existing || existing.updatedAt < row.updatedAt) {
          await (table as Dexie.Table<unknown, string>).put(row);
          changed++;
        }
      }
    }
  });
  return changed;
}
