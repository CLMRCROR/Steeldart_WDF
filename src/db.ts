import Dexie, { type EntityTable } from 'dexie';
import { createGames, emptySide, matchTotals } from './domain/rules';
import type { AppUser, Championship, Match, MatchStatus, Player, Team } from './domain/types';

// Database locale (IndexedDB) sul dispositivo: l'app funziona interamente offline.
export const db = new Dexie('steeldart-wdf') as Dexie & {
  championships: EntityTable<Championship, 'id'>;
  teams: EntityTable<Team, 'id'>;
  players: EntityTable<Player, 'id'>;
  matches: EntityTable<Match, 'id'>;
  users: EntityTable<AppUser, 'id'>;
  /** Impostazioni di questo dispositivo (non sincronizzate) */
  settings: EntityTable<{ key: string; value: unknown }, 'key'>;
};

db.version(1).stores({
  teams: 'id, name, updatedAt',
  players: 'id, teamId, name, updatedAt',
  matches: 'id, data, updatedAt, status',
});

db.version(2).stores({
  championships: 'id, name, season, updatedAt',
  teams: 'id, name, championshipId, updatedAt',
  matches: 'id, championshipId, data, updatedAt, status',
});

db.version(3).stores({
  users: 'id, email, role, teamId, championshipId, updatedAt',
  settings: 'key',
});

export const uid = () => crypto.randomUUID();
const now = () => Date.now();

// ---------------------------------------------------------------- utenti

/**
 * Identità usata finché non c'è il login: tutti i permessi, solo su questo dispositivo.
 * Con il server l'identità arriverà dal login via email.
 */
export const LOCAL_ADMIN: AppUser = {
  id: 'local-admin',
  name: 'Amministratore locale',
  email: '',
  role: 'organizzatore',
  updatedAt: 0,
};
export const PUBLIC_VIEWER = 'pubblico';

export async function saveUser(u: Partial<AppUser> & Pick<AppUser, 'name' | 'email' | 'role'>): Promise<string> {
  const id = u.id ?? uid();
  const email = u.email.trim().toLowerCase();
  const clash = (await db.users.where('email').equals(email).toArray()).find((x) => x.id !== id && !x.deleted);
  if (clash) throw new Error(`L'email ${email} è già usata da ${clash.name}`);
  await db.users.put({
    id,
    name: u.name.trim(),
    email,
    role: u.role,
    championshipId: u.championshipId || undefined,
    teamId: u.role === 'capitano' ? u.teamId || undefined : undefined,
    playerId: u.role === 'capitano' ? u.playerId || undefined : undefined,
    updatedAt: now(),
  });
  return id;
}

export async function deleteUser(id: string) {
  await db.users.update(id, { deleted: true, updatedAt: now() });
}

/** Chi sta usando il dispositivo: id utente, 'pubblico', oppure undefined = amministratore locale */
export async function setCurrentUser(id: string | undefined) {
  if (id) await db.settings.put({ key: 'currentUserId', value: id });
  else await db.settings.delete('currentUserId');
}

// ---------------------------------------------------------------- campionati

/** Stagione proposta: da settembre si propone quella dell'anno successivo */
function defaultSeason() {
  const d = new Date();
  return String(d.getMonth() >= 8 ? d.getFullYear() + 1 : d.getFullYear());
}

export const DEFAULT_STANDINGS = { mode: 'vittorie', win: 2, loss: 0 } as const;

export async function saveChampionship(c: Partial<Championship> & { name: string }): Promise<string> {
  const id = c.id ?? uid();
  const prev = c.id ? await db.championships.get(c.id) : undefined;
  await db.championships.put({
    id,
    name: c.name.trim(),
    season: (c.season ?? prev?.season ?? defaultSeason()).trim(),
    kind: c.kind ?? prev?.kind ?? 'regionale',
    area: (c.area ?? prev?.area ?? '').trim(),
    gironi: c.gironi ?? prev?.gironi ?? [],
    standings: c.standings ?? prev?.standings ?? { ...DEFAULT_STANDINGS },
    onlyValidated: c.onlyValidated ?? prev?.onlyValidated,
    updatedAt: now(),
  });
  return id;
}

export async function deleteChampionship(id: string) {
  await db.championships.update(id, { deleted: true, updatedAt: now() });
}

// ---------------------------------------------------------------- squadre

export async function saveTeam(team: Partial<Team> & { name: string }): Promise<string> {
  const id = team.id ?? uid();
  const prev = team.id ? await db.teams.get(team.id) : undefined;
  await db.teams.put({
    id,
    name: team.name.trim(),
    championshipId: 'championshipId' in team ? team.championshipId : prev?.championshipId,
    girone: ('girone' in team ? team.girone : prev?.girone)?.trim() || undefined,
    updatedAt: now(),
  });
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
  await db.players.put({
    id,
    teamId: p.teamId,
    name: p.name.trim(),
    cardNo: p.cardNo?.trim() || undefined,
    updatedAt: now(),
  });
  return id;
}

export async function deletePlayer(id: string) {
  await db.players.update(id, { deleted: true, updatedAt: now() });
}

// ---------------------------------------------------------------- partite

export async function createMatch(championshipId?: string, createdBy?: string): Promise<string> {
  const t = now();
  const c = championshipId ? await db.championships.get(championshipId) : undefined;
  const m: Match = {
    id: uid(),
    championshipId,
    createdBy,
    createdAt: t,
    updatedAt: t,
    faseRegionale: c?.area ?? '',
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
  version: number;
  exportedAt: string;
  championships?: Championship[];
  users?: AppUser[];
  teams: Team[];
  players: Player[];
  matches: Match[];
}

export async function exportBackup(): Promise<Backup> {
  return {
    app: 'steeldart-wdf',
    version: 3,
    exportedAt: new Date().toISOString(),
    championships: await db.championships.toArray(),
    users: await db.users.toArray(),
    teams: await db.teams.toArray(),
    players: await db.players.toArray(),
    matches: await db.matches.toArray(),
  };
}

/** Importa un backup: per ogni record vince la versione modificata più di recente. */
export async function importBackup(data: Backup): Promise<number> {
  if (data?.app !== 'steeldart-wdf') throw new Error('File di backup non valido');
  let changed = 0;
  await db.transaction('rw', [db.championships, db.users, db.teams, db.players, db.matches], async () => {
    for (const [table, rows] of [
      [db.championships, data.championships],
      [db.users, data.users],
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
