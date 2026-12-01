// Verifica lo schema D1 su un vero database SQLite (node:sqlite, stesso motore di D1)
// e che i dati dell'app passino dalle tabelle senza perdite.
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { addVisit } from '../../src/domain/darts';
import { confirmSide, signature } from '../../src/domain/approval';
import { createGames, emptyLineup } from '../../src/domain/rules';
import type { AppUser, Championship, Match, Player, Team } from '../../src/domain/types';
import {
  championshipToRow,
  matchToRow,
  playerToRow,
  rowToChampionship,
  rowToMatch,
  rowToPlayer,
  rowToTeam,
  rowToUser,
  teamToRow,
  upsertSql,
  userToRow,
  type ChampionshipRow,
  type MatchRow,
  type PlayerRow,
  type TeamRow,
  type UserRow,
} from './rows';

const schema = readFileSync(new URL('../migrations/0001_schema_iniziale.sql', import.meta.url), 'utf8');

let db: DatabaseSync;
let rev = 0;
type Value = null | number | bigint | string;
function put(table: string, row: object) {
  const { sql, params } = upsertSql(table, row);
  return db.prepare(sql).run(...(params as Value[]));
}
const get = <T>(table: string, id: string) => db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id) as T;

const t = 1_800_000_000_000;
const champ: Championship = {
  id: 'c1',
  name: 'Regionale Lombardia',
  season: '2027',
  kind: 'regionale',
  area: 'Lombardia',
  gironi: ['A', 'B'],
  standings: { mode: 'vittorie', win: 2, loss: 0 },
  onlyValidated: true,
  updatedAt: t,
};
const teamA: Team = { id: 'tA', name: 'Bergamo', championshipId: 'c1', girone: 'A', updatedAt: t };
const teamB: Team = { id: 'tB', name: 'Brescia', championshipId: 'c1', updatedAt: t };
const players: Player[] = ['a1', 'a2', 'b1'].map((id) => ({
  id,
  teamId: id.startsWith('a') ? 'tA' : 'tB',
  name: `Giocatore ${id}`,
  ...(id === 'a1' ? { cardNo: 'BG-27-001' } : {}),
  updatedAt: t,
}));
const captain: AppUser = {
  id: 'u1',
  name: 'Capitano A',
  email: 'cap@example.com',
  role: 'capitano',
  championshipId: 'c1',
  teamId: 'tA',
  playerId: 'a1',
  updatedAt: t,
};
const organizer: AppUser = { id: 'u2', name: 'Org', email: 'org@example.com', role: 'organizzatore', updatedAt: t };

function match(): Match {
  const m: Match = {
    id: 'm1',
    championshipId: 'c1',
    createdAt: t,
    updatedAt: t,
    faseRegionale: 'Lombardia',
    girone: 'A',
    data: '2027-01-16',
    giornata: '1',
    A: { teamId: 'tA', teamName: 'Bergamo', lineup: emptyLineup(), captain: 'Capitano A' },
    B: { teamId: 'tB', teamName: 'Brescia', lineup: emptyLineup() },
    games: createGames(),
    status: 'in_corso',
    createdBy: 'u1',
  };
  m.A.lineup.singoli = ['a1', 'a2', null];
  m.games[1].overrideA = ['a2'];
  // un po' di segnapunti: visite, sballata, chiusura con freccette al doppio
  const p = { A: ['a1'], B: ['b1'] };
  for (const s of [180, 60, 180, 60]) addVisit(m.games[0], p, s);
  addVisit(m.games[0], p, 141, { darts: 3, dartsAtDouble: 1 });
  addVisit(m.games[0], p, 100);
  for (const g of m.games.slice(2)) [g.legsA, g.legsB] = g.bestOf === 7 ? [4, 2] : [2, 1];
  return m;
}

beforeEach(() => {
  db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;'); // D1 applica le chiavi esterne
  db.exec(schema);
  rev = 0;
  put('championships', championshipToRow(champ, ++rev));
  put('teams', teamToRow(teamA, ++rev));
  put('teams', teamToRow(teamB, ++rev));
  for (const p of players) put('players', playerToRow(p, ++rev));
  put('users', userToRow(captain, ++rev));
  put('users', userToRow(organizer, ++rev));
});

describe('schema D1', () => {
  it('campionati, squadre, giocatori e utenti tornano identici', () => {
    expect(rowToChampionship(get<ChampionshipRow>('championships', 'c1'))).toEqual(champ);
    expect(rowToTeam(get<TeamRow>('teams', 'tA'))).toEqual(teamA);
    expect(rowToTeam(get<TeamRow>('teams', 'tB'))).toEqual(teamB);
    for (const p of players) expect(rowToPlayer(get<PlayerRow>('players', p.id))).toEqual(p);
    expect(rowToUser(get<UserRow>('users', 'u1'))).toEqual(captain);
    expect(rowToUser(get<UserRow>('users', 'u2'))).toEqual(organizer);
  });

  it('la partita (con segnapunti, sostituzioni e conferme) torna identica', () => {
    const m = match();
    confirmSide(m, 'A', signature(captain));
    put('matches', matchToRow(m, ++rev));
    const row = get<MatchRow>('matches', 'm1');
    expect(rowToMatch(row)).toEqual(m);
    // colonne di riepilogo calcolate con il codice dell'app
    expect(row).toMatchObject({ points_a: 7, points_b: 0, approval_state: 'in_corso', team_a_name: 'Bergamo' });
    // le colonne JSON sono interrogabili in SQL
    const visits = db
      .prepare(
        `SELECT count(*) AS n FROM matches, json_each(matches.detail, '$.games[0].legs[0].visits') WHERE matches.id = ?`,
      )
      .get('m1') as { n: number };
    expect(visits.n).toBe(5);
  });

  it('vince la modifica più recente (last write wins)', () => {
    put('teams', teamToRow({ ...teamA, name: 'Nuovo nome', updatedAt: t + 10 }, ++rev));
    put('teams', teamToRow({ ...teamA, name: 'Modifica vecchia', updatedAt: t + 5 }, ++rev));
    expect(get<TeamRow>('teams', 'tA').name).toBe('Nuovo nome');
  });

  it('email unica tra gli utenti attivi (anche se scritta in maiuscolo)', () => {
    expect(() => put('users', userToRow({ ...organizer, id: 'u3', email: 'CAP@example.com' }, ++rev))).toThrow(
      /UNIQUE/,
    );
    // un utente eliminato libera l'email
    put('users', userToRow({ ...captain, deleted: true, updatedAt: t + 1 }, ++rev));
    put('users', userToRow({ ...organizer, id: 'u3', email: 'cap@example.com' }, ++rev));
    expect(get<UserRow>('users', 'u3').email).toBe('cap@example.com');
  });

  it('rifiuta dati non validi', () => {
    // capitano senza squadra
    expect(() => put('users', userToRow({ ...captain, id: 'u9', email: 'x@y.it', teamId: undefined }, ++rev))).toThrow(
      /CHECK/,
    );
    // squadra di un campionato inesistente
    expect(() => put('teams', teamToRow({ ...teamA, id: 'tX', championshipId: 'nessuno' }, ++rev))).toThrow(
      /FOREIGN KEY/,
    );
    // tipo di campionato sconosciuto
    expect(() => put('championships', { ...championshipToRow(champ, ++rev), id: 'c9', kind: 'mondiale' })).toThrow(
      /CHECK/,
    );
  });

  it('scarica le modifiche successive a una revisione', () => {
    const since = rev;
    put('players', playerToRow({ ...players[0], name: 'Rinominato', updatedAt: t + 1 }, ++rev));
    put('matches', matchToRow(match(), ++rev));
    const changed = ['championships', 'teams', 'players', 'users', 'matches'].flatMap((table) =>
      (db.prepare(`SELECT id FROM ${table} WHERE rev > ?`).all(since) as { id: string }[]).map((r) => r.id),
    );
    expect(changed.sort()).toEqual(['a1', 'm1']);
  });
});
