import { describe, expect, it } from 'vitest';
import { createGames, emptySide } from './rules';
import { playerStandings, sortPlayers, teamStandings } from './standings';
import { emptyStats } from './stats';
import type { Championship, Match, Team } from './types';

const champ: Championship = {
  id: 'c1',
  name: 'Regionale Lombardia',
  season: '2027',
  kind: 'regionale',
  area: 'Lombardia',
  gironi: ['A'],
  standings: { mode: 'vittorie', win: 2, loss: 0 },
  updatedAt: 0,
};
const teams: Team[] = ['t1', 't2', 't3'].map((id) => ({
  id,
  name: id.toUpperCase(),
  championshipId: 'c1',
  girone: 'A',
  updatedAt: 0,
}));
teams.push({ id: 'x', name: 'Altro campionato', championshipId: 'c2', updatedAt: 0 });

/** Partita conclusa: `home` vince singoli/doppi secondo i parametri, team 5-4 per chi indicato */
function played(
  id: string,
  home: string,
  away: string,
  singoliHome: number,
  doppiHome: number,
  teamWinsHome: number,
): Match {
  const A = emptySide();
  const B = emptySide();
  A.teamId = home;
  A.teamName = home;
  B.teamId = away;
  B.teamName = away;
  A.lineup.singoli = [`${home}p1`, `${home}p2`, `${home}p3`];
  B.lineup.singoli = [`${away}p1`, `${away}p2`, `${away}p3`];
  const games = createGames();
  const set = (block: string, winsHome: number, w: number, l: number) =>
    games
      .filter((g) => g.block === block)
      .forEach((g, i) => {
        [g.legsA, g.legsB] = i < winsHome ? [w, l] : [l, w];
      });
  set('singoli', singoliHome, 4, 1);
  set('doppi', doppiHome, 4, 2);
  set('team', teamWinsHome, 2, 1);
  return {
    id,
    championshipId: 'c1',
    createdAt: 0,
    updatedAt: 0,
    faseRegionale: '',
    girone: 'A',
    data: '',
    giornata: '',
    A,
    B,
    games,
    status: 'conclusa',
  };
}

describe('classifica squadre', () => {
  // t1 batte t2 6-3 (2+2+2), t2 batte t3 5-4, t3 batte t1 9-0
  const matches = [
    played('m1', 't1', 't2', 2, 2, 5),
    played('m2', 't2', 't3', 2, 1, 5),
    played('m3', 't3', 't1', 3, 3, 9),
  ];

  it('vittorie = 2 punti, spareggio per differenza punti partita', () => {
    const rows = teamStandings(champ, teams, matches);
    expect(rows.map((r) => r.teamId)).toEqual(['t3', 't2', 't1']); // diff. punti partita: +8, -2, -6
    expect(rows.map((r) => r.points)).toEqual([2, 2, 2]);
    expect(rows[0]).toMatchObject({ played: 2, won: 1, lost: 1, matchPointsFor: 13, matchPointsAgainst: 5 });
    expect(rows.find((r) => r.teamId === 'x')).toBeUndefined();
  });

  it('modalità somma dei punti partita', () => {
    const rows = teamStandings({ ...champ, standings: { mode: 'punti_partita', win: 0, loss: 0 } }, teams, matches);
    expect(rows.map((r) => [r.teamId, r.points])).toEqual([
      ['t3', 13],
      ['t2', 8],
      ['t1', 6],
    ]);
  });

  it('solo partite convalidate, se richiesto', () => {
    const only = { ...champ, onlyValidated: true };
    expect(teamStandings(only, teams, matches).every((r) => r.played === 0)).toBe(true);
    const ok = { ...matches[0], approval: { validated: { name: 'Org', at: 0 } } };
    const rows = teamStandings(only, teams, [ok, matches[1], matches[2]]);
    expect(rows.find((r) => r.teamId === 't1')!.played).toBe(1);
    expect(rows.find((r) => r.teamId === 't3')!.played).toBe(0);
  });

  it('ignora le partite non concluse', () => {
    const m = played('m4', 't1', 't2', 3, 3, 9);
    m.games[0].legsA = null;
    const rows = teamStandings(champ, teams, [m]);
    expect(rows.every((r) => r.played === 0)).toBe(true);
  });
});

describe('classifica giocatori', () => {
  it('ordina per incontri vinti e filtra per campionato', () => {
    const matches = [played('m1', 't1', 't2', 2, 2, 5), played('m3', 't3', 't1', 3, 3, 9)];
    const rows = playerStandings(champ, teams, matches, {
      sort: 'vittorie',
      teamOf: (p) => p.slice(0, 2),
    });
    // t3p1..3 vincono 1 singolo ciascuno; t1p1, t1p2 vincono 1, t1p3 0
    expect(rows[0].gamesWon).toBe(1);
    expect(rows.at(-1)!.gamesWon).toBe(0);
    expect(rows.every((r) => ['t1', 't2', 't3'].includes(r.playerId.slice(0, 2)))).toBe(true);
  });

  it('criteri di ordinamento', () => {
    const a = { ...emptyStats('a'), gamesWon: 3, gamesPlayed: 6, points: 600, darts: 30 };
    const b = { ...emptyStats('b'), gamesWon: 2, gamesPlayed: 2, points: 300, darts: 30 };
    expect(sortPlayers([b, a], 'vittorie')[0].playerId).toBe('a');
    expect(sortPlayers([a, b], 'percentuale')[0].playerId).toBe('b');
    expect(sortPlayers([b, a], 'media')[0].playerId).toBe('a');
  });
});
