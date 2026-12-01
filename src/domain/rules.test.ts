import { describe, expect, it } from 'vitest';
import {
  createGames,
  emptySide,
  isValidResult,
  matchTotals,
  possibleResults,
  teamPoints,
  validateSide,
} from './rules';
import type { Lineup, Match } from './types';

function makeMatch(A?: Partial<Lineup>, B?: Partial<Lineup>): Match {
  const a = emptySide();
  const b = emptySide();
  Object.assign(a.lineup, A);
  Object.assign(b.lineup, B);
  return {
    id: 'm',
    createdAt: 0,
    updatedAt: 0,
    faseRegionale: '',
    girone: '',
    data: '2027-01-01',
    giornata: '1',
    A: a,
    B: b,
    games: createGames(),
    status: 'formazioni',
  };
}

/** 6 giocatori, ognuno in 2 blocchi */
const six: Lineup = {
  singoli: ['p1', 'p2', 'p3'],
  doppi: [
    ['p4', 'p5'],
    ['p6', 'p1'],
    ['p2', 'p3'],
  ],
  team: ['p4', 'p5', 'p6'],
  riserve: ['r1', 'r2'],
};

/** 12 giocatori, ognuno in 1 blocco */
const twelve: Lineup = {
  singoli: ['p1', 'p2', 'p3'],
  doppi: [
    ['p4', 'p5'],
    ['p6', 'p7'],
    ['p8', 'p9'],
  ],
  team: ['p10', 'p11', 'p12'],
  riserve: [null, null],
};

describe('validazione formazioni', () => {
  it('accetta 6 giocatori in 2 blocchi ciascuno', () => {
    const { issues, stats } = validateSide(makeMatch(six), 'A');
    expect(issues).toEqual([]);
    expect(stats.playerCount).toBe(6);
  });

  it('accetta 12 giocatori in 1 blocco ciascuno', () => {
    const { issues, stats } = validateSide(makeMatch(twelve), 'A');
    expect(issues).toEqual([]);
    expect(stats.playerCount).toBe(12);
  });

  it('rifiuta un giocatore in 3 blocchi', () => {
    const l: Lineup = { ...six, team: ['p1', 'p5', 'p6'] };
    const { issues } = validateSide(makeMatch(l), 'A');
    expect(issues.some((i) => i.message.includes('3 blocchi'))).toBe(true);
  });

  it('rifiuta lo stesso giocatore due volte nello stesso blocco', () => {
    const l: Lineup = { ...twelve, singoli: ['p1', 'p1', 'p3'] };
    const { issues } = validateSide(makeMatch(l), 'A');
    expect(issues.some((i) => i.message.includes('più volte'))).toBe(true);
  });

  it('segnala posizioni vuote', () => {
    const { issues } = validateSide(makeMatch(), 'A');
    expect(issues[0].message).toContain('12 posizioni');
  });

  it('rifiuta una riserva che è anche titolare', () => {
    const l: Lineup = { ...twelve, riserve: ['p1', null] };
    const { issues } = validateSide(makeMatch(l), 'A');
    expect(issues.some((i) => i.message.includes('sia titolare sia riserva'))).toBe(true);
  });

  it('conta i blocchi delle riserve entrate in campo', () => {
    // r1 entra nel singolo 1 (p1 ha già singoli+doppi) e poi nel doppio 1 e nel team
    const m = makeMatch(six);
    m.games.find((g) => g.id === 'S1')!.overrideA = ['r1'];
    m.games.find((g) => g.id === 'D1')!.overrideA = ['r1', 'p5'];
    expect(validateSide(m, 'A').issues).toEqual([]);
    m.games.find((g) => g.id === 'T1')!.overrideA = ['r1'];
    expect(validateSide(m, 'A').issues.some((i) => i.message.includes('3 blocchi'))).toBe(true);
  });
});

describe('risultati', () => {
  it('best of 7 si vince a 4, best of 3 a 2', () => {
    expect(isValidResult(7, 4, 3)).toBe(true);
    expect(isValidResult(7, 4, 4)).toBe(false);
    expect(isValidResult(7, 3, 2)).toBe(false);
    expect(isValidResult(3, 2, 1)).toBe(true);
    expect(isValidResult(3, 3, 1)).toBe(false);
    expect(possibleResults(3)).toEqual([
      [2, 0],
      [2, 1],
      [1, 2],
      [0, 2],
    ]);
  });

  function playTeam(m: Match, winsA: number) {
    m.games
      .filter((g) => g.block === 'team')
      .forEach((g, i) => {
        if (i < winsA) {
          g.legsA = 2;
          g.legsB = 1;
        } else {
          g.legsA = 0;
          g.legsB = 2;
        }
      });
  }

  it.each([
    [9, 3, 0],
    [8, 3, 0],
    [7, 3, 0],
    [6, 2, 1],
    [5, 2, 1],
    [4, 1, 2],
    [3, 1, 2],
    [2, 0, 3],
    [0, 0, 3],
  ])('team %i vittorie su 9 => %i-%i', (wins, a, b) => {
    const m = makeMatch();
    playTeam(m, wins);
    expect(teamPoints(m)).toEqual({ A: a, B: b });
  });

  it('punti team determinati in anticipo', () => {
    const m = makeMatch();
    const team = m.games.filter((g) => g.block === 'team');
    team.slice(0, 7).forEach((g) => {
      g.legsA = 2;
      g.legsB = 0;
    });
    expect(teamPoints(m)).toEqual({ A: 3, B: 0 });
    const m2 = makeMatch();
    m2.games
      .filter((g) => g.block === 'team')
      .slice(0, 6)
      .forEach((g) => {
        g.legsA = 2;
        g.legsB = 0;
      });
    expect(teamPoints(m2)).toBeNull();
  });

  it('calcola il risultato finale e le legs', () => {
    const m = makeMatch();
    for (const g of m.games) {
      if (g.block === 'singoli') [g.legsA, g.legsB] = [4, 2]; // 3-0
      if (g.block === 'doppi') [g.legsA, g.legsB] = [3, 4]; // 0-3
    }
    playTeam(m, 5); // 2-1
    const t = matchTotals(m);
    expect(t.points).toEqual({ A: 5, B: 4 });
    expect(t.complete).toBe(true);
    expect(t.winner).toBe('A');
    expect(t.legs).toEqual({ A: 12 + 9 + 10, B: 6 + 12 + 5 + 8 });
  });
});
