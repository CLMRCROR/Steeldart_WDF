import { useState } from 'react';
import { saveTeam } from '../db';
import { useChampionships, useCurrentUser, useTeams } from '../hooks';
import { canManageTeam } from '../domain/permissions';
import { Empty, Header, Page } from '../components/Layout';
import ChampionshipSelect, { rememberedChampionship } from '../components/ChampionshipSelect';
import type { Team } from '../domain/types';

export default function TeamsPage() {
  const teams = useTeams();
  const championships = useChampionships();
  const [champ, setChamp] = useState(rememberedChampionship);
  const [name, setName] = useState('');
  const [girone, setGirone] = useState('');
  const current = championships?.find((c) => c.id === champ);
  const me = useCurrentUser() ?? null;

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !champ) return;
    await saveTeam({ name, championshipId: champ, girone });
    setName('');
  }

  const groups: { title: string; id: string; teams: Team[] }[] = [];
  const visible = (teams ?? []).filter((t) => !champ || t.championshipId === champ);
  for (const c of championships ?? []) {
    const ts = visible.filter((t) => t.championshipId === c.id);
    if (ts.length) groups.push({ title: `${c.name} · ${c.season}`, id: c.id, teams: ts });
  }
  const orphans = visible.filter((t) => !championships?.some((c) => c.id === t.championshipId));
  if (orphans.length) groups.push({ title: 'Senza campionato', id: '', teams: orphans });

  return (
    <>
      <Header title="Squadre" />
      <Page nav>
        {championships && championships.length === 0 ? (
          <p className="banner warn">
            Ogni squadra dev'essere iscritta a un campionato: <a href="#/campionati">crea prima il campionato</a>.
          </p>
        ) : (
          <>
            <ChampionshipSelect value={champ} onChange={setChamp} allowAll />
            {champ && !canManageTeam(me, null, champ) ? null : champ ? (
              <form className="inline-form spaced" onSubmit={add}>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome nuova squadra" />
                <input
                  className="narrow"
                  value={girone}
                  onChange={(e) => setGirone(e.target.value)}
                  placeholder="Girone"
                  list="gironi"
                />
                <datalist id="gironi">
                  {current?.gironi.map((g) => (
                    <option key={g} value={g} />
                  ))}
                </datalist>
                <button className="btn primary" disabled={!name.trim()}>
                  Aggiungi
                </button>
              </form>
            ) : (
              <p className="hint">Scegli un campionato per iscrivere una nuova squadra.</p>
            )}
          </>
        )}
        {teams && teams.length === 0 && <Empty>Nessuna squadra.</Empty>}
        {groups.map((g) => (
          <section key={g.id}>
            {(!champ || g.id === '') && <h2>{g.title}</h2>}
            <ul className="list">
              {g.teams.map((t) => (
                <li key={t.id}>
                  <a href={`#/squadre/${t.id}`} className="row-link">
                    <span>
                      {t.name}
                      {t.girone && <small className="muted"> · girone {t.girone}</small>}
                      {!t.championshipId && <small className="warn-text"> · da assegnare</small>}
                    </span>
                    <span className="chev">›</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </Page>
    </>
  );
}
