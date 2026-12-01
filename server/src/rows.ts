// Conversione tra gli oggetti dell'app (src/domain/types.ts) e le righe delle tabelle D1
// (server/migrations). Usata dal Worker per scrivere/leggere e per la sincronizzazione.

import type { AppUser, Championship, Game, Lineup, Match, Player, Team } from '../../src/domain/types';
import { approvalState } from '../../src/domain/approval';
import { matchTotals } from '../../src/domain/rules';

type Bool = 0 | 1;
const bool = (v: boolean | undefined): Bool => (v ? 1 : 0);
/** undefined → null (D1 non accetta undefined) */
const nul = <T>(v: T | undefined): T | null => (v === undefined ? null : v);

/** Colonne comuni gestite dal server */
export interface SyncColumns {
  updated_at: number;
  deleted: Bool;
  rev: number;
}

// ---------------------------------------------------------------------------

export interface ChampionshipRow extends SyncColumns {
  id: string;
  name: string;
  season: string;
  kind: Championship['kind'];
  area: string;
  gironi: string;
  standings_mode: Championship['standings']['mode'];
  standings_win: number;
  standings_loss: number;
  only_validated: Bool;
}

export function championshipToRow(c: Championship, rev: number): ChampionshipRow {
  return {
    id: c.id,
    name: c.name,
    season: c.season,
    kind: c.kind,
    area: c.area,
    gironi: JSON.stringify(c.gironi),
    standings_mode: c.standings.mode,
    standings_win: c.standings.win,
    standings_loss: c.standings.loss,
    only_validated: bool(c.onlyValidated),
    updated_at: c.updatedAt,
    deleted: bool(c.deleted),
    rev,
  };
}

export function rowToChampionship(r: ChampionshipRow): Championship {
  const c: Championship = {
    id: r.id,
    name: r.name,
    season: r.season,
    kind: r.kind,
    area: r.area,
    gironi: JSON.parse(r.gironi),
    standings: { mode: r.standings_mode, win: r.standings_win, loss: r.standings_loss },
    updatedAt: r.updated_at,
  };
  if (r.only_validated) c.onlyValidated = true;
  if (r.deleted) c.deleted = true;
  return c;
}

// ---------------------------------------------------------------------------

export interface TeamRow extends SyncColumns {
  id: string;
  championship_id: string | null;
  name: string;
  girone: string | null;
}

export function teamToRow(t: Team, rev: number): TeamRow {
  return {
    id: t.id,
    championship_id: nul(t.championshipId),
    name: t.name,
    girone: nul(t.girone),
    updated_at: t.updatedAt,
    deleted: bool(t.deleted),
    rev,
  };
}

export function rowToTeam(r: TeamRow): Team {
  const t: Team = { id: r.id, name: r.name, updatedAt: r.updated_at };
  if (r.championship_id !== null) t.championshipId = r.championship_id;
  if (r.girone !== null) t.girone = r.girone;
  if (r.deleted) t.deleted = true;
  return t;
}

// ---------------------------------------------------------------------------

export interface PlayerRow extends SyncColumns {
  id: string;
  team_id: string;
  name: string;
  card_no: string | null;
}

export function playerToRow(p: Player, rev: number): PlayerRow {
  return {
    id: p.id,
    team_id: p.teamId,
    name: p.name,
    card_no: nul(p.cardNo),
    updated_at: p.updatedAt,
    deleted: bool(p.deleted),
    rev,
  };
}

export function rowToPlayer(r: PlayerRow): Player {
  const p: Player = { id: r.id, teamId: r.team_id, name: r.name, updatedAt: r.updated_at };
  if (r.card_no !== null) p.cardNo = r.card_no;
  if (r.deleted) p.deleted = true;
  return p;
}

// ---------------------------------------------------------------------------

export interface UserRow extends SyncColumns {
  id: string;
  name: string;
  email: string;
  role: AppUser['role'];
  championship_id: string | null;
  team_id: string | null;
  player_id: string | null;
}

export function userToRow(u: AppUser, rev: number): UserRow {
  return {
    id: u.id,
    name: u.name,
    email: u.email.trim().toLowerCase(),
    role: u.role,
    championship_id: nul(u.championshipId),
    team_id: nul(u.teamId),
    player_id: nul(u.playerId),
    updated_at: u.updatedAt,
    deleted: bool(u.deleted),
    rev,
  };
}

export function rowToUser(r: UserRow): AppUser {
  const u: AppUser = { id: r.id, name: r.name, email: r.email, role: r.role, updatedAt: r.updated_at };
  if (r.championship_id !== null) u.championshipId = r.championship_id;
  if (r.team_id !== null) u.teamId = r.team_id;
  if (r.player_id !== null) u.playerId = r.player_id;
  if (r.deleted) u.deleted = true;
  return u;
}

// ---------------------------------------------------------------------------

/** Contenuto della colonna JSON `detail` */
export interface MatchDetail {
  A: { lineup: Lineup };
  B: { lineup: Lineup };
  games: Game[];
}

export interface MatchRow extends SyncColumns {
  id: string;
  championship_id: string | null;
  data: string;
  giornata: string;
  girone: string;
  fase_regionale: string;
  team_a_id: string | null;
  team_a_name: string;
  team_b_id: string | null;
  team_b_name: string;
  captain_a: string | null;
  captain_b: string | null;
  status: Match['status'];
  points_a: number;
  points_b: number;
  legs_a: number;
  legs_b: number;
  winner: 'A' | 'B' | null;
  approval_state: ReturnType<typeof approvalState>;
  approval: string;
  detail: string;
  created_by: string | null;
  created_at: number;
}

export function matchToRow(m: Match, rev: number): MatchRow {
  const t = matchTotals(m);
  const detail: MatchDetail = {
    A: { lineup: m.A.lineup },
    B: { lineup: m.B.lineup },
    games: m.games,
  };
  return {
    id: m.id,
    championship_id: nul(m.championshipId),
    data: m.data,
    giornata: m.giornata,
    girone: m.girone,
    fase_regionale: m.faseRegionale,
    team_a_id: m.A.teamId,
    team_a_name: m.A.teamName,
    team_b_id: m.B.teamId,
    team_b_name: m.B.teamName,
    captain_a: nul(m.A.captain),
    captain_b: nul(m.B.captain),
    status: m.status,
    points_a: t.points.A,
    points_b: t.points.B,
    legs_a: t.legs.A,
    legs_b: t.legs.B,
    winner: t.winner,
    approval_state: approvalState(m),
    approval: JSON.stringify(m.approval ?? {}),
    detail: JSON.stringify(detail),
    created_by: nul(m.createdBy),
    created_at: m.createdAt,
    updated_at: m.updatedAt,
    deleted: bool(m.deleted),
    rev,
  };
}

export function rowToMatch(r: MatchRow): Match {
  const detail: MatchDetail = JSON.parse(r.detail);
  const approval = JSON.parse(r.approval);
  const m: Match = {
    id: r.id,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    faseRegionale: r.fase_regionale,
    girone: r.girone,
    data: r.data,
    giornata: r.giornata,
    A: { teamId: r.team_a_id, teamName: r.team_a_name, lineup: detail.A.lineup },
    B: { teamId: r.team_b_id, teamName: r.team_b_name, lineup: detail.B.lineup },
    games: detail.games,
    status: r.status,
  };
  if (r.championship_id !== null) m.championshipId = r.championship_id;
  if (r.captain_a !== null) m.A.captain = r.captain_a;
  if (r.captain_b !== null) m.B.captain = r.captain_b;
  if (Object.keys(approval).length) m.approval = approval;
  if (r.created_by !== null) m.createdBy = r.created_by;
  if (r.deleted) m.deleted = true;
  return m;
}

// ---------------------------------------------------------------------------

/** Ordine delle colonne per INSERT/UPSERT generici */
export function upsertSql(table: string, row: object): { sql: string; params: unknown[] } {
  const cols = Object.keys(row);
  const updates = cols.filter((c) => c !== 'id').map((c) => `${c} = excluded.${c}`);
  return {
    sql: `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})
          ON CONFLICT (id) DO UPDATE SET ${updates.join(', ')}
          WHERE excluded.updated_at >= ${table}.updated_at`,
    params: Object.values(row),
  };
}
