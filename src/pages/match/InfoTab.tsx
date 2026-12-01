import type { Match, SideKey } from '../../domain/types';
import { emptyLineup } from '../../domain/rules';
import { useTeams } from '../../hooks';
import type { UpdateMatch } from '../MatchPage';

export default function InfoTab({ match, update }: { match: Match; update: UpdateMatch }) {
  const teams = useTeams() ?? [];

  function setTeam(side: SideKey, teamId: string) {
    const s = match[side];
    const hasLineup = [...s.lineup.singoli, ...s.lineup.doppi.flat(), ...s.lineup.team, ...s.lineup.riserve].some(Boolean);
    if (hasLineup && !confirm('Cambiando squadra la formazione verrà azzerata. Continuare?')) return;
    const team = teams.find((t) => t.id === teamId);
    update((m) => {
      m[side].teamId = team?.id ?? null;
      m[side].teamName = team?.name ?? '';
      m[side].lineup = emptyLineup();
      for (const g of m.games) {
        if (side === 'A') delete g.overrideA;
        else delete g.overrideB;
      }
    });
  }

  const field = (key: 'faseRegionale' | 'girone' | 'giornata', label: string) => (
    <label className="field">
      <span>{label}</span>
      <input value={match[key]} onChange={(e) => update((m) => void (m[key] = e.target.value))} />
    </label>
  );

  return (
    <div className="form">
      <div className="grid2">
        <label className="field">
          <span>Data</span>
          <input type="date" value={match.data} onChange={(e) => update((m) => void (m.data = e.target.value))} />
        </label>
        {field('giornata', 'Giornata')}
        {field('faseRegionale', 'Fase regionale')}
        {field('girone', 'Girone')}
      </div>

      <div className="grid2 spaced">
        {(['A', 'B'] as const).map((side) => (
          <fieldset key={side} className="card">
            <legend>Squadra {side}</legend>
            <label className="field">
              <span>Squadra</span>
              <select value={match[side].teamId ?? ''} onChange={(e) => setTeam(side, e.target.value)}>
                <option value="">— scegli —</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
                {match[side].teamId && !teams.some((t) => t.id === match[side].teamId) && (
                  <option value={match[side].teamId!}>{match[side].teamName}</option>
                )}
              </select>
            </label>
            <label className="field">
              <span>Capitano</span>
              <input
                value={match[side].captain ?? ''}
                onChange={(e) => update((m) => void (m[side].captain = e.target.value))}
              />
            </label>
          </fieldset>
        ))}
      </div>
      {teams.length < 2 && (
        <p className="hint">
          Servono almeno due squadre: <a href="#/squadre">crea le squadre</a>.
        </p>
      )}
      <a className="btn primary block spaced" href={`#/partita/${match.id}/formazioni`}>
        Avanti: formazioni ›
      </a>
    </div>
  );
}
