import type { Championship, Match, PlayerId, Team } from './types';
import { matchTotals } from './rules';
import { isOfficial } from './approval';
import { average, checkoutPct, collectStats, type PlayerStats, type StatsFilter } from './stats';

// ---------------------------------------------------------------------------
// Classifica squadre
// ---------------------------------------------------------------------------

export interface TeamRow {
  teamId: string;
  name: string;
  girone?: string;
  played: number;
  won: number;
  lost: number;
  /** Punti in classifica */
  points: number;
  /** Punti del foglio partita fatti / subiti (es. 6–3) */
  matchPointsFor: number;
  matchPointsAgainst: number;
  legsFor: number;
  legsAgainst: number;
}

/** Partite concluse di un campionato (eventualmente di un solo girone) */
export function championshipMatches(c: Championship, matches: Match[], teams: Team[], girone?: string): Match[] {
  const inGirone = new Set(
    teams.filter((t) => t.championshipId === c.id && (!girone || t.girone === girone)).map((t) => t.id),
  );
  return matches.filter(
    (m) =>
      !m.deleted &&
      m.championshipId === c.id &&
      (!c.onlyValidated || isOfficial(m)) &&
      (!girone || (m.A.teamId && inGirone.has(m.A.teamId) && m.B.teamId && inGirone.has(m.B.teamId))),
  );
}

/**
 * Classifica: punti (secondo le regole del campionato), poi differenza punti partita,
 * differenza legs, legs fatte, nome.
 */
export function teamStandings(c: Championship, teams: Team[], matches: Match[], girone?: string): TeamRow[] {
  const rows = new Map<string, TeamRow>();
  for (const t of teams) {
    if (t.deleted || t.championshipId !== c.id || (girone && t.girone !== girone)) continue;
    rows.set(t.id, {
      teamId: t.id,
      name: t.name,
      girone: t.girone,
      played: 0,
      won: 0,
      lost: 0,
      points: 0,
      matchPointsFor: 0,
      matchPointsAgainst: 0,
      legsFor: 0,
      legsAgainst: 0,
    });
  }
  for (const m of championshipMatches(c, matches, teams, girone)) {
    const tot = matchTotals(m);
    if (!tot.complete || !tot.winner) continue;
    for (const side of ['A', 'B'] as const) {
      const other = side === 'A' ? 'B' : 'A';
      const r = m[side].teamId ? rows.get(m[side].teamId!) : undefined;
      if (!r) continue;
      const won = tot.winner === side;
      r.played++;
      if (won) r.won++;
      else r.lost++;
      r.matchPointsFor += tot.points[side];
      r.matchPointsAgainst += tot.points[other];
      r.legsFor += tot.legs[side];
      r.legsAgainst += tot.legs[other];
      r.points += c.standings.mode === 'punti_partita' ? tot.points[side] : won ? c.standings.win : c.standings.loss;
    }
  }
  return [...rows.values()].sort(
    (a, b) =>
      b.points - a.points ||
      b.matchPointsFor - b.matchPointsAgainst - (a.matchPointsFor - a.matchPointsAgainst) ||
      b.legsFor - b.legsAgainst - (a.legsFor - a.legsAgainst) ||
      b.legsFor - a.legsFor ||
      a.name.localeCompare(b.name, 'it'),
  );
}

// ---------------------------------------------------------------------------
// Classifica giocatori
// ---------------------------------------------------------------------------

export type PlayerSort = 'vittorie' | 'percentuale' | 'media' | 'chiusure' | 'legs';

export const PLAYER_SORT_LABEL: Record<PlayerSort, string> = {
  vittorie: 'Incontri vinti',
  percentuale: '% vittorie',
  media: 'Media',
  chiusure: '% chiusura',
  legs: 'Differenza legs',
};

const winPct = (s: PlayerStats) => (s.gamesPlayed ? s.gamesWon / s.gamesPlayed : -1);
const avg = (s: PlayerStats) => average(s.points, s.darts) ?? -1;
const legDiff = (s: PlayerStats) => s.legsFor - s.legsAgainst;

const SORTERS: Record<PlayerSort, ((s: PlayerStats) => number)[]> = {
  vittorie: [(s) => s.gamesWon, winPct, legDiff, avg],
  percentuale: [winPct, (s) => s.gamesWon, legDiff, avg],
  media: [avg, (s) => s.gamesWon, legDiff],
  chiusure: [(s) => checkoutPct(s) ?? -1, (s) => s.checkouts, avg],
  legs: [legDiff, (s) => s.legsFor, (s) => s.gamesWon, avg],
};

export function sortPlayers(rows: PlayerStats[], by: PlayerSort): PlayerStats[] {
  const keys = SORTERS[by];
  return [...rows].sort((a, b) => {
    for (const k of keys) {
      const d = k(b) - k(a);
      if (d) return d;
    }
    return 0;
  });
}

/** Classifica giocatori di un campionato (solo giocatori delle squadre iscritte) */
export function playerStandings(
  c: Championship,
  teams: Team[],
  matches: Match[],
  opts: StatsFilter & {
    girone?: string;
    sort: PlayerSort;
    minGames?: number;
    teamOf: (p: PlayerId) => string | undefined;
  },
): PlayerStats[] {
  const ms = championshipMatches(c, matches, teams, opts.girone);
  const allowed = new Set(
    teams.filter((t) => t.championshipId === c.id && (!opts.girone || t.girone === opts.girone)).map((t) => t.id),
  );
  const stats = collectStats(ms, { block: opts.block });
  const rows = [...stats.values()].filter((s) => {
    const team = opts.teamOf(s.playerId);
    return team && allowed.has(team) && s.gamesPlayed >= (opts.minGames ?? 0) && (s.gamesPlayed > 0 || s.darts > 0);
  });
  return sortPlayers(rows, opts.sort);
}
