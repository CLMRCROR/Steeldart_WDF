import { useState } from 'react';
import { BLOCK_LABEL, BLOCKS } from '../domain/rules';
import { collectStats } from '../domain/stats';
import type { Block } from '../domain/types';
import { useAllPlayers, useMatches, usePlayerNames, useTeams } from '../hooks';
import { Header, Page } from '../components/Layout';
import StatsTable from '../components/StatsTable';

/** Medie e statistiche di tutti i giocatori su tutte le partite */
export default function StatsPage() {
  const matches = useMatches() ?? [];
  const teams = useTeams() ?? [];
  const players = useAllPlayers() ?? [];
  const nameOf = usePlayerNames();
  const [teamId, setTeamId] = useState('');
  const [block, setBlock] = useState<Block | ''>('');

  const stats = collectStats(matches, { block: block || undefined });
  const only = teamId ? new Set(players.filter((p) => p.teamId === teamId).map((p) => p.id)) : undefined;

  return (
    <>
      <Header title="Medie giocatori" back="/" />
      <Page>
        <div className="grid2 filters">
          <select value={teamId} onChange={(e) => setTeamId(e.target.value)}>
            <option value="">Tutte le squadre</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <select value={block} onChange={(e) => setBlock(e.target.value as Block | '')}>
            <option value="">Tutti i blocchi</option>
            {BLOCKS.map((b) => (
              <option key={b} value={b}>
                {BLOCK_LABEL[b]}
              </option>
            ))}
          </select>
        </div>
        <StatsTable stats={stats} nameOf={nameOf} only={only} />
        <p className="hint">
          Media = punti ÷ freccette × 3, calcolata solo sugli incontri giocati con il segnapunti. Gli incontri vinti
          contano anche i risultati inseriti a mano.
        </p>
      </Page>
    </>
  );
}
