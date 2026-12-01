import { useState } from 'react';
import { saveChampionship } from '../db';
import { useChampionships, useCurrentUser, useTeams } from '../hooks';
import { canManageAll } from '../domain/permissions';
import { navigate } from '../router';
import { Empty, Header, Page } from '../components/Layout';

export const KIND_LABEL = { regionale: 'Regionale', nazionale: 'Nazionale', altro: 'Altro' } as const;

export default function ChampionshipsPage() {
  const list = useChampionships();
  const teams = useTeams() ?? [];
  const [name, setName] = useState('');
  const me = useCurrentUser() ?? null;

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const id = await saveChampionship({ name });
    setName('');
    navigate(`/campionati/${id}`);
  }

  return (
    <>
      <Header title="Campionati" />
      <Page nav>
        {canManageAll(me) && (
          <form className="inline-form" onSubmit={add}>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Es. Campionato a Squadre – Lombardia"
            />
            <button className="btn primary" disabled={!name.trim()}>
              Crea
            </button>
          </form>
        )}
        {list && list.length === 0 && <Empty>Nessun campionato. Crea il campionato, poi iscrivi le squadre.</Empty>}
        <ul className="list">
          {list?.map((c) => {
            const n = teams.filter((t) => t.championshipId === c.id).length;
            return (
              <li key={c.id}>
                <a href={`#/campionati/${c.id}`} className="row-link">
                  <span>
                    {c.name}
                    <small className="muted sub">
                      {KIND_LABEL[c.kind]} · {c.season}
                      {c.area && ` · ${c.area}`} · {n} squadr{n === 1 ? 'a' : 'e'}
                    </small>
                  </span>
                  <span className="chev">›</span>
                </a>
              </li>
            );
          })}
        </ul>
      </Page>
    </>
  );
}
