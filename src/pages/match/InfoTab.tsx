import type { Match, SideKey } from '../../domain/types';
import { emptyLineup } from '../../domain/rules';
import { useChampionships, useCurrentUser, useTeams, useUsers } from '../../hooks';
import type { UpdateMatch } from '../MatchPage';

export default function InfoTab({ match, update }: { match: Match; update: UpdateMatch }) {
  const allTeams = useTeams() ?? [];
  const me = useCurrentUser();
  const users = useUsers() ?? [];
  const championships = useChampionships() ?? [];
  const champ = championships.find((c) => c.id === match.championshipId);
  // solo le squadre del campionato (e del girone, se indicato)
  const teams = allTeams.filter(
    (t) => t.championshipId === match.championshipId && (!match.girone || !t.girone || t.girone === match.girone),
  );

  function setChampionship(id: string) {
    if (
      (match.A.teamId || match.B.teamId) &&
      !confirm('Cambiando campionato verranno tolte le squadre scelte. Continuare?')
    )
      return;
    const c = championships.find((x) => x.id === id);
    update((m) => {
      m.championshipId = id || undefined;
      if (c?.area) m.faseRegionale = c.area;
      for (const side of ['A', 'B'] as const) {
        m[side].teamId = null;
        m[side].teamName = '';
        m[side].lineup = emptyLineup();
      }
      for (const g of m.games) {
        delete g.overrideA;
        delete g.overrideB;
      }
    });
  }

  function setTeam(side: SideKey, teamId: string) {
    const s = match[side];
    const hasLineup = [...s.lineup.singoli, ...s.lineup.doppi.flat(), ...s.lineup.team, ...s.lineup.riserve].some(
      Boolean,
    );
    if (hasLineup && !confirm('Cambiando squadra la formazione verrà azzerata. Continuare?')) return;
    const team = teams.find((t) => t.id === teamId);
    // un capitano deve sempre avere la propria squadra in partita
    if (me?.role === 'capitano') {
      const otherSide = match[side === 'A' ? 'B' : 'A'].teamId;
      if (teamId !== me.teamId && otherSide !== me.teamId) {
        alert('Come capitano puoi creare solo partite della tua squadra: sceglila prima.');
        return;
      }
    }
    const captainUser = users.find((u) => u.role === 'capitano' && u.teamId === teamId);
    update((m) => {
      m[side].captain = captainUser?.name ?? '';
      if (team?.girone && !m.girone) m.girone = team.girone;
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
      <label className="field">
        <span>Campionato</span>
        <select value={match.championshipId ?? ''} onChange={(e) => setChampionship(e.target.value)}>
          <option value="">— scegli —</option>
          {championships.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} · {c.season}
            </option>
          ))}
        </select>
      </label>
      <div className="grid2">
        <label className="field">
          <span>Data</span>
          <input type="date" value={match.data} onChange={(e) => update((m) => void (m.data = e.target.value))} />
        </label>
        {field('giornata', 'Giornata')}
        {field('faseRegionale', champ && champ.kind !== 'regionale' ? 'Fase' : 'Fase regionale')}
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
          Servono almeno due squadre iscritte al campionato: <a href="#/squadre">gestisci le squadre</a>.
        </p>
      )}
      <a className="btn primary block spaced" href={`#/partita/${match.id}/formazioni`}>
        Avanti: formazioni ›
      </a>
    </div>
  );
}
