import type { Block, Game, Match, PlayerId } from './types';
import { gamePlayers, gameWinner } from './rules';

export interface PlayerStats {
  playerId: PlayerId;
  /** Punti e freccette registrati con il segnapunti */
  points: number;
  darts: number;
  first9Points: number;
  first9Darts: number;
  visits: number;
  n180: number;
  n140: number; // 140-179
  n100: number; // 100-139
  highestCheckout: number;
  /** Freccette tirate al doppio e chiusure riuscite (% di chiusura) */
  doubleDarts: number;
  checkouts: number;
  /** Leg vinta con meno freccette (solo incontri individuali) */
  bestLeg: number | null;
  legsPlayed: number;
  legsWon: number;
  /** Incontri e legs dal risultato del foglio (anche senza segnapunti) */
  gamesPlayed: number;
  gamesWon: number;
  legsFor: number;
  legsAgainst: number;
}

export function emptyStats(playerId: PlayerId): PlayerStats {
  return {
    playerId,
    points: 0,
    darts: 0,
    first9Points: 0,
    first9Darts: 0,
    visits: 0,
    n180: 0,
    n140: 0,
    n100: 0,
    highestCheckout: 0,
    doubleDarts: 0,
    checkouts: 0,
    bestLeg: null,
    legsPlayed: 0,
    legsWon: 0,
    gamesPlayed: 0,
    gamesWon: 0,
    legsFor: 0,
    legsAgainst: 0,
  };
}

/** Media a 3 freccette */
export function average(points: number, darts: number): number | null {
  return darts > 0 ? (points / darts) * 3 : null;
}

/** Percentuale di chiusura: chiusure / freccette al doppio */
export function checkoutPct(s: { checkouts: number; doubleDarts: number }): number | null {
  return s.doubleDarts > 0 ? (s.checkouts / s.doubleDarts) * 100 : null;
}

export function fmtPct(v: number | null | undefined): string {
  return v == null ? '–' : `${v.toFixed(1).replace('.', ',')}%`;
}

export function fmtAvg(v: number | null | undefined): string {
  return v == null ? '–' : v.toFixed(2).replace('.', ',');
}

function get(map: Map<PlayerId, PlayerStats>, id: PlayerId) {
  if (!map.has(id)) map.set(id, emptyStats(id));
  return map.get(id)!;
}

/** Aggiunge alle statistiche le visite registrate nel segnapunti di un incontro */
export function addGameScoring(map: Map<PlayerId, PlayerStats>, game: Game) {
  for (const leg of game.legs ?? []) {
    const perPlayerVisits = new Map<PlayerId, number>();
    const legDarts = new Map<PlayerId, number>();
    for (const v of leg.visits) {
      if (!v.player) continue;
      const s = get(map, v.player);
      const k = perPlayerVisits.get(v.player) ?? 0;
      perPlayerVisits.set(v.player, k + 1);
      legDarts.set(v.player, (legDarts.get(v.player) ?? 0) + v.darts);
      s.points += v.score;
      s.darts += v.darts;
      s.visits++;
      if (k < 3) {
        s.first9Points += v.score;
        s.first9Darts += v.darts;
      }
      if (v.score === 180) s.n180++;
      else if (v.score >= 140) s.n140++;
      else if (v.score >= 100) s.n100++;
      s.doubleDarts += v.dartsAtDouble ?? (v.checkout ? 1 : 0);
      if (v.checkout) {
        s.checkouts++;
        s.highestCheckout = Math.max(s.highestCheckout, v.score);
      }
    }
    if (!leg.winner) continue;
    for (const [p, darts] of legDarts) {
      const s = get(map, p);
      s.legsPlayed++;
      const side = leg.visits.find((v) => v.player === p)!.side;
      if (side === leg.winner) {
        s.legsWon++;
        if (game.block !== 'doppi') s.bestLeg = s.bestLeg == null ? darts : Math.min(s.bestLeg, darts);
      }
    }
  }
}

export interface StatsFilter {
  /** 'individuali' = singoli + team */
  block?: Block | 'individuali';
}

function blockMatches(filter: StatsFilter, block: Block) {
  if (!filter.block) return true;
  if (filter.block === 'individuali') return block !== 'doppi';
  return filter.block === block;
}

/** Statistiche di tutti i giocatori su un insieme di partite */
export function collectStats(matches: Match[], filter: StatsFilter = {}): Map<PlayerId, PlayerStats> {
  const map = new Map<PlayerId, PlayerStats>();
  for (const m of matches) {
    if (m.deleted) continue;
    for (const g of m.games) {
      if (!blockMatches(filter, g.block)) continue;
      addGameScoring(map, g);
      const w = gameWinner(g);
      if (!w) continue;
      for (const side of ['A', 'B'] as const) {
        for (const p of gamePlayers(m, g, side)) {
          if (!p) continue;
          const s = get(map, p);
          s.gamesPlayed++;
          if (w === side) s.gamesWon++;
          s.legsFor += (side === 'A' ? g.legsA : g.legsB) ?? 0;
          s.legsAgainst += (side === 'A' ? g.legsB : g.legsA) ?? 0;
        }
      }
    }
  }
  return map;
}

/** Statistiche del solo incontro (per il segnapunti) */
export function gameStats(game: Game): Map<PlayerId, PlayerStats> {
  const map = new Map<PlayerId, PlayerStats>();
  addGameScoring(map, game);
  return map;
}

/** Chiusure / freccette al doppio di una squadra in un incontro */
export function sideCheckouts(game: Game, side: 'A' | 'B') {
  const res = { checkouts: 0, doubleDarts: 0 };
  for (const l of game.legs ?? [])
    for (const v of l.visits)
      if (v.side === side) {
        res.doubleDarts += v.dartsAtDouble ?? (v.checkout ? 1 : 0);
        if (v.checkout) res.checkouts++;
      }
  return res;
}

/** Media di squadra in un incontro */
export function sideAverage(game: Game, side: 'A' | 'B'): number | null {
  let p = 0;
  let d = 0;
  for (const l of game.legs ?? [])
    for (const v of l.visits)
      if (v.side === side) {
        p += v.score;
        d += v.darts;
      }
  return average(p, d);
}
