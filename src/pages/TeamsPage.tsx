import { useState } from 'react';
import { saveTeam } from '../db';
import { useTeams } from '../hooks';
import { Empty, Header, Page } from '../components/Layout';

export default function TeamsPage() {
  const teams = useTeams();
  const [name, setName] = useState('');

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await saveTeam({ name });
    setName('');
  }

  return (
    <>
      <Header title="Squadre" back="/" />
      <Page>
        <form className="inline-form" onSubmit={add}>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome nuova squadra" />
          <button className="btn primary" disabled={!name.trim()}>
            Aggiungi
          </button>
        </form>
        {teams && teams.length === 0 && <Empty>Nessuna squadra.</Empty>}
        <ul className="list">
          {teams?.map((t) => (
            <li key={t.id}>
              <a href={`#/squadre/${t.id}`} className="row-link">
                {t.name}
                <span className="chev">›</span>
              </a>
            </li>
          ))}
        </ul>
      </Page>
    </>
  );
}
