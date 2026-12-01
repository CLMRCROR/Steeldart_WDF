import type { Game, Leg, PlayerId, SideKey, Visit } from './types';
import { legsToWin } from './rules';

// ---------------------------------------------------------------------------
// Matematica del bersaglio
// ---------------------------------------------------------------------------

export const START_SCORE = 501;

interface Dart {
  label: string;
  value: number;
  double: boolean;
}

const SEGMENTS = Array.from({ length: 20 }, (_, i) => i + 1);

const ALL_DARTS: Dart[] = [
  ...SEGMENTS.map((n) => ({ label: `S${n}`, value: n, double: false })),
  ...SEGMENTS.map((n) => ({ label: `D${n}`, value: n * 2, double: true })),
  ...SEGMENTS.map((n) => ({ label: `T${n}`, value: n * 3, double: false })),
  { label: '25', value: 25, double: false },
  { label: 'Bull', value: 50, double: true },
];
const FINISHING = ALL_DARTS.filter((d) => d.double);

/** Punteggi ottenibili con 3 freccette (0..180, esclusi 163, 166, 169, 172, 173, 175, 176, 178, 179) */
const VALID_VISITS = (() => {
  const singles = [0, ...ALL_DARTS.map((d) => d.value)];
  const set = new Set<number>();
  for (const a of singles) for (const b of singles) for (const c of singles) set.add(a + b + c);
  return set;
})();

export function isPossibleVisit(score: number): boolean {
  return VALID_VISITS.has(score);
}

// Preferenze per i suggerimenti di chiusura
const DOUBLE_PREF = [20, 16, 8, 18, 12, 10, 4, 6, 14, 2, 9, 5, 13, 7, 3, 11, 15, 17, 19, 1, 25];
const doubleRank = (d: Dart) => {
  const n = d.value === 50 ? 25 : d.value / 2;
  return DOUBLE_PREF.indexOf(n);
};
const setupPenalty = (d: Dart) => {
  if (d.label.startsWith('T')) return 20 - d.value / 3; // T20 = 0, T19 = 1 ...
  if (d.label.startsWith('S')) return 25 + (20 - d.value);
  if (d.value === 25) return 40;
  if (d.value === 50) return 45;
  return 50; // doppio come freccia di preparazione
};

/** Miglior percorso di chiusura per ogni punteggio 2..170 (al massimo 3 freccette) */
const CHECKOUTS: Map<number, { darts: Dart[]; cost: number }> = (() => {
  const best = new Map<number, { darts: Dart[]; cost: number }>();
  const consider = (darts: Dart[]) => {
    const total = darts.reduce((s, d) => s + d.value, 0);
    const last = darts[darts.length - 1];
    const cost =
      darts.length * 10000 + doubleRank(last) * 100 + darts.slice(0, -1).reduce((s, d) => s + setupPenalty(d), 0);
    const cur = best.get(total);
    if (!cur || cost < cur.cost) best.set(total, { darts, cost });
  };
  for (const f of FINISHING) {
    consider([f]);
    for (const a of ALL_DARTS) {
      consider([a, f]);
      for (const b of ALL_DARTS) consider([a, b, f]);
    }
  }
  return best;
})();

/** Suggerimento di chiusura, es. "T20 T20 Bull" (null se non chiudibile in 3 freccette) */
export function checkoutHint(remaining: number): string | null {
  const c = CHECKOUTS.get(remaining);
  return c ? c.darts.map((d) => d.label).join(' ') : null;
}

/** Numero minimo di freccette per chiudere `remaining` (null se impossibile in una visita) */
export function minCheckoutDarts(remaining: number): number | null {
  return CHECKOUTS.get(remaining)?.darts.length ?? null;
}

// ---------------------------------------------------------------------------
// Stato di una leg / incontro nel segnapunti
// ---------------------------------------------------------------------------

export function remaining(leg: Leg, side: SideKey): number {
  return START_SCORE - leg.visits.filter((v) => v.side === side).reduce((s, v) => s + v.score, 0);
}

export function other(side: SideKey): SideKey {
  return side === 'A' ? 'B' : 'A';
}

/** Squadra che deve tirare nella leg (null se la leg è finita) */
export function sideToThrow(leg: Leg): SideKey | null {
  if (leg.winner) return null;
  return leg.visits.length % 2 === 0 ? leg.starter : other(leg.starter);
}

/** Giocatore che tira la prossima visita della squadra `side` */
export function nextThrower(leg: Leg, side: SideKey, players: (PlayerId | null)[]): PlayerId | null {
  if (players.length <= 1) return players[0] ?? null;
  const k = leg.visits.filter((v) => v.side === side).length;
  const swap = side === 'A' ? leg.swapA : leg.swapB;
  return players[(k + (swap ? 1 : 0)) % players.length];
}

export function legsWon(game: Game): { A: number; B: number } {
  const res = { A: 0, B: 0 };
  for (const l of game.legs ?? []) if (l.winner) res[l.winner]++;
  return res;
}

export function gameOver(game: Game): SideKey | null {
  const w = legsWon(game);
  const t = legsToWin(game.bestOf);
  return w.A >= t ? 'A' : w.B >= t ? 'B' : null;
}

/** Leg in corso (ne crea una nuova se necessario). Modifica `game`. */
export function currentLeg(game: Game, firstStarter: SideKey = 'A'): Leg | null {
  if (gameOver(game)) return null;
  game.legs ??= [];
  const last = game.legs[game.legs.length - 1];
  if (last && !last.winner) return last;
  // le legs alternano chi inizia
  const starter = last ? other(last.starter) : firstStarter;
  const leg: Leg = { starter, visits: [] };
  game.legs.push(leg);
  return leg;
}

/** Riporta legsA/legsB del foglio in linea con il segnapunti */
export function syncGameResult(game: Game) {
  if (!game.legs?.some((l) => l.visits.length)) return;
  const w = legsWon(game);
  game.legsA = w.A;
  game.legsB = w.B;
}

export type VisitOutcome =
  | { kind: 'ok' }
  | { kind: 'bust' }
  | { kind: 'checkout'; minDarts: number }
  | { kind: 'invalid'; message: string };

/** Valuta un punteggio inserito per la squadra al tiro */
export function evaluateVisit(rem: number, score: number): VisitOutcome {
  if (!Number.isInteger(score) || score < 0 || score > 180 || !isPossibleVisit(score)) {
    return { kind: 'invalid', message: `${score} non è un punteggio possibile` };
  }
  const left = rem - score;
  if (left === 0) {
    const min = minCheckoutDarts(score);
    return min ? { kind: 'checkout', minDarts: min } : { kind: 'bust' };
  }
  if (left < 0 || left === 1) return { kind: 'bust' };
  return { kind: 'ok' };
}

/**
 * Massimo di freccette che si possono tirare a un doppio di chiusura partendo da `rem`:
 * 3 se si è già su un doppio, 2 se serve una freccia di preparazione, 1 se ne servono due.
 */
export function maxDartsAtDouble(rem: number): number {
  const min = minCheckoutDarts(rem);
  return min ? 4 - min : 0;
}

/** Freccette al doppio possibili per una visita (0 = non serve chiederlo) */
export function doubleAttemptsRange(
  rem: number,
  score: number,
  outcome: VisitOutcome,
  checkoutDarts?: number,
): { min: number; max: number } {
  const max = maxDartsAtDouble(rem);
  if (max === 0) return { min: 0, max: 0 };
  if (outcome.kind === 'checkout') {
    const d = checkoutDarts ?? 3;
    return { min: 1, max: Math.max(1, d - (outcome.minDarts - 1)) };
  }
  // un tiro al doppio lascia il residuo a 50 o meno (oppure fa sballare)
  if (outcome.kind === 'bust' || rem - score <= 50) return { min: 0, max };
  return { min: 0, max: 0 };
}

export interface VisitOptions {
  /** Freccette usate per chiudere */
  darts?: number;
  /** Freccette tirate al doppio */
  dartsAtDouble?: number;
  /** "Sballato" premuto esplicitamente */
  bust?: boolean;
}

/**
 * Registra una visita. Restituisce l'esito; per una chiusura servono le freccette usate.
 * Modifica `game` (legs e risultato).
 */
export function addVisit(
  game: Game,
  players: Record<SideKey, (PlayerId | null)[]>,
  score: number,
  opts: VisitOptions = {},
): VisitOutcome {
  const leg = currentLeg(game);
  if (!leg) return { kind: 'invalid', message: 'Incontro già concluso' };
  const side = sideToThrow(leg)!;
  const rem = remaining(leg, side);
  const outcome: VisitOutcome = opts.bust ? { kind: 'bust' } : evaluateVisit(rem, score);
  if (outcome.kind === 'invalid') return outcome;
  if (outcome.kind === 'checkout' && (opts.darts == null || opts.darts < outcome.minDarts || opts.darts > 3)) {
    return outcome; // il chiamante deve chiedere le freccette
  }
  const visit: Visit = {
    side,
    player: nextThrower(leg, side, players[side]),
    score: outcome.kind === 'bust' ? 0 : score,
    darts: outcome.kind === 'checkout' ? opts.darts! : 3,
  };
  const range = doubleAttemptsRange(rem, score, outcome, opts.darts);
  if (range.max > 0) {
    const atDouble = opts.dartsAtDouble ?? range.min;
    visit.dartsAtDouble = Math.min(range.max, Math.max(range.min, atDouble));
  }
  if (outcome.kind === 'bust') visit.bust = true;
  if (outcome.kind === 'checkout') {
    visit.checkout = true;
    leg.winner = side;
  }
  leg.visits.push(visit);
  syncGameResult(game);
  return outcome;
}

/** Annulla l'ultima visita (anche se aveva chiuso una leg) */
export function undoVisit(game: Game): boolean {
  const legs = game.legs ?? [];
  // rimuove legs vuote in coda
  while (legs.length && legs[legs.length - 1].visits.length === 0 && legs.length > 1) legs.pop();
  const leg = legs[legs.length - 1];
  if (!leg || leg.visits.length === 0) return false;
  leg.visits.pop();
  delete leg.winner;
  syncGameResult(game);
  if (!legs.some((l) => l.visits.length)) {
    game.legsA = null;
    game.legsB = null;
  }
  return true;
}
