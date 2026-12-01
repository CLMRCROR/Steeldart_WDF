import type { Block, Game, Lineup, Match, MatchSide, PlayerId, SideKey } from './types';

// ---------------------------------------------------------------------------
// Struttura del foglio partita
// ---------------------------------------------------------------------------

export const BLOCKS: Block[] = ['singoli', 'doppi', 'team'];

export const BLOCK_LABEL: Record<Block, string> = {
  singoli: 'Singoli',
  doppi: 'Doppi',
  team: 'Team',
};

export const BEST_OF: Record<Block, 3 | 7> = { singoli: 7, doppi: 7, team: 3 };

/** Numero massimo di blocchi a cui un giocatore può partecipare */
export const MAX_BLOCKS_PER_PLAYER = 2;
export const MIN_PLAYERS = 6;
export const MAX_PLAYERS = 12;

/**
 * Ordine degli incontri del blocco TEAM, come da foglio:
 * A1-B1, A2-B2, A3-B3, A2-B1, A3-B2, A1-B3, A3-B1, A2-B3, A1-B2
 * (indici 0-based: [slot A, slot B])
 */
export const TEAM_ORDER: [number, number][] = [
  [0, 0],
  [1, 1],
  [2, 2],
  [1, 0],
  [2, 1],
  [0, 2],
  [2, 0],
  [1, 2],
  [0, 1],
];

export function emptyLineup(): Lineup {
  return {
    singoli: [null, null, null],
    doppi: [
      [null, null],
      [null, null],
      [null, null],
    ],
    team: [null, null, null],
    riserve: [null, null],
  };
}

export function emptySide(): MatchSide {
  return { teamId: null, teamName: '', lineup: emptyLineup() };
}

export function createGames(): Game[] {
  const games: Game[] = [];
  for (let i = 0; i < 3; i++)
    games.push({ id: `S${i + 1}`, block: 'singoli', index: i, bestOf: 7, legsA: null, legsB: null });
  for (let i = 0; i < 3; i++)
    games.push({ id: `D${i + 1}`, block: 'doppi', index: i, bestOf: 7, legsA: null, legsB: null });
  for (let i = 0; i < TEAM_ORDER.length; i++)
    games.push({ id: `T${i + 1}`, block: 'team', index: i, bestOf: 3, legsA: null, legsB: null });
  return games;
}

export function slotLabel(side: SideKey, slotIndex: number): string {
  return `${side}${slotIndex + 1}`;
}

/** Posizione (slot) della squadra `side` nella partita: per il team è A1/A2/A3, altrimenti l'indice */
export function gameSlot(game: Game, side: SideKey): number {
  if (game.block !== 'team') return game.index;
  const [a, b] = TEAM_ORDER[game.index];
  return side === 'A' ? a : b;
}

/** Giocatori previsti dalla formazione per una partita */
export function lineupPlayers(lineup: Lineup, game: Game, side: SideKey): (PlayerId | null)[] {
  switch (game.block) {
    case 'singoli':
      return [lineup.singoli[game.index]];
    case 'doppi':
      return [...lineup.doppi[game.index]];
    case 'team':
      return [lineup.team[gameSlot(game, side)]];
  }
}

/** Giocatori che scendono effettivamente in campo (formazione + eventuali sostituzioni) */
export function gamePlayers(match: Match, game: Game, side: SideKey): (PlayerId | null)[] {
  const override = side === 'A' ? game.overrideA : game.overrideB;
  if (override && override.length) return override;
  return lineupPlayers(match[side].lineup, game, side);
}

// ---------------------------------------------------------------------------
// Validazione formazioni
// ---------------------------------------------------------------------------

export interface Issue {
  level: 'error' | 'warning';
  message: string;
}

export interface SideStats {
  /** Titolari distinti schierati nei blocchi */
  playerCount: number;
  /** Blocchi in cui gioca ciascun giocatore */
  blocksByPlayer: Map<PlayerId, Set<Block>>;
}

/**
 * Valida la formazione di una squadra tenendo conto anche delle sostituzioni
 * già effettuate nelle partite.
 */
export function validateSide(
  match: Match,
  side: SideKey,
  nameOf: (id: PlayerId) => string = (id) => id,
): { issues: Issue[]; stats: SideStats } {
  const issues: Issue[] = [];
  const lineup = match[side].lineup;
  const blocksByPlayer = new Map<PlayerId, Set<Block>>();
  // per ogni blocco: giocatore -> posizioni occupate
  const positions: Record<Block, Map<PlayerId, Set<number>>> = {
    singoli: new Map(),
    doppi: new Map(),
    team: new Map(),
  };
  let emptySlots = 0;

  const games = match.games.length ? match.games : createGames();
  for (const game of games) {
    const players = gamePlayers(match, game, side);
    const pos = gameSlot(game, side);
    for (const p of players) {
      if (!p) continue;
      if (!blocksByPlayer.has(p)) blocksByPlayer.set(p, new Set());
      blocksByPlayer.get(p)!.add(game.block);
      const m = positions[game.block];
      if (!m.has(p)) m.set(p, new Set());
      m.get(p)!.add(pos);
    }
  }

  // slot vuoti nella formazione
  emptySlots += lineup.singoli.filter((p) => !p).length;
  emptySlots += lineup.doppi.flat().filter((p) => !p).length;
  emptySlots += lineup.team.filter((p) => !p).length;
  if (emptySlots > 0) {
    issues.push({ level: 'error', message: `${emptySlots} posizion${emptySlots === 1 ? 'e' : 'i'} da assegnare` });
  }

  // stesso giocatore due volte nello stesso blocco
  for (const block of BLOCKS) {
    for (const [p, pos] of positions[block]) {
      if (pos.size > 1) {
        issues.push({
          level: 'error',
          message: `${nameOf(p)} compare più volte nel blocco ${BLOCK_LABEL[block]}`,
        });
      }
    }
  }
  // stesso giocatore due volte nello stesso doppio
  lineup.doppi.forEach((pair, i) => {
    if (pair[0] && pair[0] === pair[1]) {
      issues.push({ level: 'error', message: `Doppio ${i + 1}: stesso giocatore in entrambe le posizioni` });
    }
  });

  // massimo 2 blocchi per giocatore
  for (const [p, blocks] of blocksByPlayer) {
    if (blocks.size > MAX_BLOCKS_PER_PLAYER) {
      issues.push({
        level: 'error',
        message: `${nameOf(p)} è schierato in ${blocks.size} blocchi (max ${MAX_BLOCKS_PER_PLAYER})`,
      });
    }
  }

  // riserve
  const titolari = new Set<PlayerId>([
    ...lineup.singoli,
    ...lineup.doppi.flat(),
    ...lineup.team,
  ].filter((p): p is PlayerId => !!p));
  const riserve = lineup.riserve.filter((p): p is PlayerId => !!p);
  if (riserve.length === 2 && riserve[0] === riserve[1]) {
    issues.push({ level: 'error', message: 'Le due riserve sono lo stesso giocatore' });
  }
  for (const r of riserve) {
    if (titolari.has(r)) {
      issues.push({ level: 'error', message: `${nameOf(r)} è sia titolare sia riserva` });
    }
  }

  const playerCount = titolari.size;
  if (emptySlots === 0 && (playerCount < MIN_PLAYERS || playerCount > MAX_PLAYERS)) {
    issues.push({
      level: 'error',
      message: `Servono da ${MIN_PLAYERS} a ${MAX_PLAYERS} giocatori (attuali: ${playerCount})`,
    });
  }

  return { issues, stats: { playerCount, blocksByPlayer } };
}

// ---------------------------------------------------------------------------
// Punteggi
// ---------------------------------------------------------------------------

export function legsToWin(bestOf: number): number {
  return Math.floor(bestOf / 2) + 1;
}

export function isValidResult(bestOf: number, a: number, b: number): boolean {
  const target = legsToWin(bestOf);
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0) return false;
  return (a === target && b < target) || (b === target && a < target);
}

/** Tutti i risultati possibili, es. best of 3: 2-0, 2-1, 1-2, 0-2 */
export function possibleResults(bestOf: number): [number, number][] {
  const t = legsToWin(bestOf);
  const res: [number, number][] = [];
  for (let l = 0; l < t; l++) res.push([t, l]);
  for (let l = t - 1; l >= 0; l--) res.push([l, t]);
  return res;
}

export function gameWinner(game: Game): SideKey | null {
  if (game.legsA == null || game.legsB == null) return null;
  if (!isValidResult(game.bestOf, game.legsA, game.legsB)) return null;
  return game.legsA > game.legsB ? 'A' : 'B';
}

export interface BlockScore {
  A: number;
  B: number;
  played: number;
  total: number;
}

export function blockScore(match: Match, block: Block): BlockScore {
  const games = match.games.filter((g) => g.block === block);
  const s: BlockScore = { A: 0, B: 0, played: 0, total: games.length };
  for (const g of games) {
    const w = gameWinner(g);
    if (w) {
      s[w]++;
      s.played++;
    }
  }
  return s;
}

/** Punti team in base alle vittorie su 9: 9:0 8:1 7:2 => 3 pt ; 6:3 5:4 => 2 pt ; 4:5 3:6 => 1 pt ; altrimenti 0 */
export function teamPointsForWins(wins: number): number {
  if (wins >= 7) return 3;
  if (wins >= 5) return 2;
  if (wins >= 3) return 1;
  return 0;
}

/**
 * Punteggio del blocco team (3 punti in palio).
 * Restituisce null finché il risultato non è matematicamente deciso.
 */
export function teamPoints(match: Match): { A: number; B: number } | null {
  const s = blockScore(match, 'team');
  const remaining = s.total - s.played;
  const lo = teamPointsForWins(s.A);
  const hi = teamPointsForWins(s.A + remaining);
  if (lo !== hi) return null;
  return { A: lo, B: 3 - lo };
}

export interface MatchTotals {
  singoli: BlockScore;
  doppi: BlockScore;
  team: BlockScore;
  teamPoints: { A: number; B: number } | null;
  points: { A: number; B: number };
  legs: { A: number; B: number };
  complete: boolean;
  winner: SideKey | null;
}

export function matchTotals(match: Match): MatchTotals {
  const singoli = blockScore(match, 'singoli');
  const doppi = blockScore(match, 'doppi');
  const team = blockScore(match, 'team');
  const tp = teamPoints(match);
  const points = {
    A: singoli.A + doppi.A + (tp?.A ?? 0),
    B: singoli.B + doppi.B + (tp?.B ?? 0),
  };
  const legs = { A: 0, B: 0 };
  for (const g of match.games) {
    if (gameWinner(g)) {
      legs.A += g.legsA ?? 0;
      legs.B += g.legsB ?? 0;
    }
  }
  const complete = match.games.length > 0 && match.games.every((g) => gameWinner(g) !== null);
  // 9 punti in palio: chi ne ha garantiti 5 ha vinto
  const guaranteedA = singoli.A + doppi.A + teamPointsForWins(team.A);
  const guaranteedB = singoli.B + doppi.B + teamPointsForWins(team.B);
  const winner: SideKey | null = guaranteedA >= 5 ? 'A' : guaranteedB >= 5 ? 'B' : null;
  return { singoli, doppi, team, teamPoints: tp, points, legs, complete, winner };
}
