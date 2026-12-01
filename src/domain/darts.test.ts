import { describe, expect, it } from 'vitest';
import {
  addVisit,
  checkoutHint,
  currentLeg,
  evaluateVisit,
  isPossibleVisit,
  maxDartsAtDouble,
  minCheckoutDarts,
  nextThrower,
  remaining,
  undoVisit,
} from './darts';
import { checkoutPct, collectStats, gameStats, sideAverage, sideCheckouts } from './stats';
import { createGames, emptySide, gameWinner } from './rules';
import type { Game, Match } from './types';

const single = { A: ['a1'], B: ['b1'] };

function newGame(id = 'S1'): Game {
  return structuredClone(createGames().find((g) => g.id === id)!);
}

/** Gioca una leg da 9 freccette per A (B tira 60 a visita) */
function nineDarter(g: Game, p = single) {
  if (currentLeg(g)!.starter === 'B') addVisit(g, p, 60);
  for (const s of [180, 60, 180, 60]) addVisit(g, p, s);
  return addVisit(g, p, 141, { darts: 3 });
}

describe('matematica freccette', () => {
  it('punteggi di visita impossibili', () => {
    for (const n of [163, 166, 169, 172, 173, 175, 176, 178, 179, 181]) expect(isPossibleVisit(n)).toBe(false);
    for (const n of [0, 1, 26, 60, 100, 140, 171, 174, 177, 180]) expect(isPossibleVisit(n)).toBe(true);
  });

  it('chiusure possibili e freccette minime', () => {
    expect(minCheckoutDarts(170)).toBe(3);
    expect(minCheckoutDarts(169)).toBeNull();
    expect(minCheckoutDarts(159)).toBeNull();
    expect(minCheckoutDarts(100)).toBe(2);
    expect(minCheckoutDarts(99)).toBe(3);
    expect(minCheckoutDarts(40)).toBe(1);
    expect(minCheckoutDarts(50)).toBe(1);
    expect(minCheckoutDarts(41)).toBe(2);
    expect(minCheckoutDarts(1)).toBeNull();
    expect(checkoutHint(170)).toBe('T20 T20 Bull');
    expect(checkoutHint(40)).toBe('D20');
    expect(checkoutHint(32)).toBe('D16');
    expect(checkoutHint(100)).toBe('T20 D20');
  });

  it('sballate', () => {
    expect(evaluateVisit(40, 41).kind).toBe('bust');
    expect(evaluateVisit(40, 39).kind).toBe('bust'); // resta 1
    expect(evaluateVisit(40, 38).kind).toBe('ok');
    expect(evaluateVisit(40, 40)).toEqual({ kind: 'checkout', minDarts: 1 });
    expect(evaluateVisit(169, 169).kind).toBe('invalid');
    expect(evaluateVisit(159, 159).kind).toBe('bust'); // 159 non si chiude
  });
});

describe('segnapunti', () => {
  it('alterna i turni, registra sballate e chiusure', () => {
    const g = newGame();
    addVisit(g, single, 100);
    addVisit(g, single, 45);
    const leg = g.legs![0];
    expect(remaining(leg, 'A')).toBe(401);
    expect(remaining(leg, 'B')).toBe(456);
    for (const sc of [140, 0, 140, 0]) addVisit(g, single, sc);
    expect(remaining(leg, 'A')).toBe(121);
    // sballata: il residuo non cambia ma contano 3 freccette
    expect(addVisit(g, single, 140).kind).toBe('bust');
    expect(remaining(leg, 'A')).toBe(121);
    expect(leg.visits.at(-1)).toMatchObject({ side: 'A', score: 0, darts: 3, bust: true });
    expect(leg.visits.map((v) => v.side).join('')).toBe('ABABABA');
  });

  it('chiede le freccette alla chiusura e assegna la leg', () => {
    const g = newGame();
    for (const s of [180, 60, 180, 60]) addVisit(g, single, s);
    expect(addVisit(g, single, 141)).toEqual({ kind: 'checkout', minDarts: 3 });
    expect(g.legs![0].visits.length).toBe(4); // non registrata
    addVisit(g, single, 141, { darts: 3 });
    expect(g.legs![0].winner).toBe('A');
    expect([g.legsA, g.legsB]).toEqual([1, 0]);
    // la leg successiva la inizia B
    expect(currentLeg(g)!.starter).toBe('B');
  });

  it('chiude l\'incontro al raggiungimento delle legs necessarie', () => {
    const g = newGame('T1'); // best of 3
    nineDarter(g);
    // seconda leg: inizia B, ma vince A
    nineDarter(g);
    expect(gameWinner(g)).toBe('A');
    expect(addVisit(g, single, 60).kind).toBe('invalid');
  });

  it('annulla anche una chiusura', () => {
    const g = newGame();
    nineDarter(g);
    expect(g.legsA).toBe(1);
    undoVisit(g);
    expect(g.legs![0].winner).toBeUndefined();
    expect(g.legsA).toBe(0);
    undoVisit(g);
    undoVisit(g);
    undoVisit(g);
    undoVisit(g);
    expect(g.legsA).toBeNull();
    expect(undoVisit(g)).toBe(false);
  });

  it('nei doppi i giocatori si alternano', () => {
    const g = newGame('D1');
    const p = { A: ['a1', 'a2'], B: ['b1', 'b2'] };
    for (let i = 0; i < 4; i++) addVisit(g, p, 60);
    expect(g.legs![0].visits.map((v) => v.player)).toEqual(['a1', 'b1', 'a2', 'b2']);
    const leg = g.legs![0];
    expect(nextThrower(leg, 'A', p.A)).toBe('a1');
    leg.swapA = true;
    expect(nextThrower(leg, 'A', p.A)).toBe('a2');
  });
});

describe('statistiche', () => {
  it('media, first 9, 180, chiusura più alta, leg migliore', () => {
    const g = newGame();
    nineDarter(g);
    const s = gameStats(g);
    const a = s.get('a1')!;
    expect(a.points).toBe(501);
    expect(a.darts).toBe(9);
    expect((a.points / a.darts) * 3).toBeCloseTo(167);
    expect(a.n180).toBe(2);
    expect(a.highestCheckout).toBe(141);
    expect(a.bestLeg).toBe(9);
    expect(a.legsWon).toBe(1);
    const b = s.get('b1')!;
    expect((b.points / b.darts) * 3).toBe(60);
    expect(sideAverage(g, 'B')).toBe(60);
  });

  it('aggrega più partite e conta gli incontri vinti', () => {
    const m: Match = {
      id: 'm',
      createdAt: 0,
      updatedAt: 0,
      faseRegionale: '',
      girone: '',
      data: '',
      giornata: '',
      A: emptySide(),
      B: emptySide(),
      games: createGames(),
      status: 'in_corso',
    };
    m.A.lineup.singoli = ['a1', 'a2', 'a3'];
    m.B.lineup.singoli = ['b1', 'b2', 'b3'];
    const s1 = m.games[0];
    for (let i = 0; i < 4; i++) nineDarter(s1);
    const st = collectStats([m, m]);
    expect(st.get('a1')!.gamesWon).toBe(2);
    expect(st.get('a1')!.legsWon).toBe(8);
    expect(st.get('b1')!.gamesPlayed).toBe(2);
    expect(st.get('b1')!.gamesWon).toBe(0);
  });
});

describe('percentuale di chiusura', () => {
  it('freccette massime al doppio in base al residuo', () => {
    expect(maxDartsAtDouble(40)).toBe(3);
    expect(maxDartsAtDouble(50)).toBe(3);
    expect(maxDartsAtDouble(41)).toBe(2);
    expect(maxDartsAtDouble(100)).toBe(2);
    expect(maxDartsAtDouble(170)).toBe(1);
    expect(maxDartsAtDouble(159)).toBe(0);
    expect(maxDartsAtDouble(171)).toBe(0);
  });

  it('registra le freccette al doppio e calcola la percentuale', () => {
    const g = newGame();
    for (const s of [180, 60, 180, 60]) addVisit(g, single, s); // A resta 141, B 381
    addVisit(g, single, 101, { dartsAtDouble: 0 }); // A resta 40
    addVisit(g, single, 60);
    addVisit(g, single, 0, { dartsAtDouble: 3 }); // A manca 3 volte D20
    addVisit(g, single, 60);
    addVisit(g, single, 20, { dartsAtDouble: 1 }); // A: 1 al doppio, poi S10 -> resta 20
    addVisit(g, single, 60);
    addVisit(g, single, 20, { darts: 2, dartsAtDouble: 2 }); // chiude D10 alla seconda
    const a = gameStats(g).get('a1')!;
    expect(a.doubleDarts).toBe(0 + 3 + 1 + 2);
    expect(a.checkouts).toBe(1);
    expect(checkoutPct(a)).toBeCloseTo(16.67, 1);
    expect(sideCheckouts(g, 'A')).toEqual({ checkouts: 1, doubleDarts: 6 });
    // B non è mai stato in zona chiusura
    expect(gameStats(g).get('b1')!.doubleDarts).toBe(0);
  });

  it('limita le freccette al doppio a quelle possibili', () => {
    const g = newGame();
    for (const s of [180, 60, 180, 60]) addVisit(g, single, s); // A resta 141
    addVisit(g, single, 141, { darts: 3, dartsAtDouble: 3 }); // 141 richiede 2 freccette di preparazione
    expect(g.legs![0].visits.at(-1)!.dartsAtDouble).toBe(1);
    const h = newGame();
    addVisit(h, single, 26, { dartsAtDouble: 2 }); // da 501 impossibile
    expect(h.legs![0].visits[0].dartsAtDouble).toBeUndefined();
  });
});

