import { collectStats } from '../../domain/stats';
import type { Match, PlayerId } from '../../domain/types';
import { usePlayerNames } from '../../hooks';
import StatsTable from '../../components/StatsTable';
import { gamePlayers } from '../../domain/rules';

/** Medie dei giocatori nella partita */
export default function MatchStatsTab({ match }: { match: Match }) {
  const nameOf = usePlayerNames();
  const stats = collectStats([match]);
  const hasScoring = match.games.some((g) => g.legs?.some((l) => l.visits.length));

  return (
    <>
      {!hasScoring && (
        <p className="hint">
          Le medie vengono calcolate dagli incontri giocati con il segnapunti 501. Apri un incontro nella scheda{' '}
          <a href={`#/partita/${match.id}/risultati`}>Risultati</a> e premi «Segnapunti 501».
        </p>
      )}
      {(['A', 'B'] as const).map((side) => {
        const ids = new Set<PlayerId>();
        for (const g of match.games) for (const p of gamePlayers(match, g, side)) if (p) ids.add(p);
        return (
          <section key={side}>
            <h2>{match[side].teamName || `Squadra ${side}`}</h2>
            <StatsTable stats={stats} nameOf={nameOf} only={ids} />
          </section>
        );
      })}
    </>
  );
}
