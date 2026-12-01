import { useState } from 'react';
import { deletePlayer, deleteTeam, savePlayer, saveTeam } from '../db';
import { useMatches, usePlayers, useTeam } from '../hooks';
import { average, collectStats, fmtAvg } from '../domain/stats';
import { navigate } from '../router';
import { Empty, Header, Page } from '../components/Layout';
import type { Player } from '../domain/types';

export default function TeamPage({ id }: { id: string }) {
  const team = useTeam(id);
  const players = usePlayers(id);
  const [name, setName] = useState('');
  const [cardNo, setCardNo] = useState('');
  const [editing, setEditing] = useState<Player | null>(null);
  const stats = collectStats(useMatches() ?? []);

  if (team === undefined) return null;
  if (!team || team.deleted)
    return (
      <>
        <Header title="Squadra" back="/squadre" />
        <Page>
          <Empty>Squadra non trovata.</Empty>
        </Page>
      </>
    );

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await savePlayer({ teamId: id, name, cardNo });
    setName('');
    setCardNo('');
  }

  async function rename() {
    const n = prompt('Nome squadra', team!.name);
    if (n && n.trim()) await saveTeam({ id, name: n });
  }

  async function remove() {
    if (confirm(`Eliminare la squadra "${team!.name}" e i suoi giocatori? Le partite già registrate restano.`)) {
      await deleteTeam(id);
      navigate('/squadre');
    }
  }

  return (
    <>
      <Header
        title={team.name}
        back="/squadre"
        actions={
          <button className="btn ghost" onClick={rename}>
            Rinomina
          </button>
        }
      />
      <Page>
        <h2>
          Giocatori ({players?.length ?? 0}) <small className="muted">· media a 3 freccette</small>
        </h2>
        <form className="inline-form" onSubmit={add}>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome e cognome" />
          <input
            value={cardNo}
            onChange={(e) => setCardNo(e.target.value)}
            placeholder="Tessera"
            className="narrow"
          />
          <button className="btn primary" disabled={!name.trim()}>
            +
          </button>
        </form>
        {players && players.length === 0 && <Empty>Nessun giocatore.</Empty>}
        <ul className="list">
          {players?.map((p) =>
            editing?.id === p.id ? (
              <li key={p.id}>
                <form
                  className="inline-form"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (editing.name.trim()) await savePlayer(editing);
                    setEditing(null);
                  }}
                >
                  <input
                    autoFocus
                    value={editing.name}
                    onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  />
                  <input
                    className="narrow"
                    value={editing.cardNo ?? ''}
                    placeholder="Tessera"
                    onChange={(e) => setEditing({ ...editing, cardNo: e.target.value })}
                  />
                  <button className="btn primary">OK</button>
                </form>
              </li>
            ) : (
              <li key={p.id} className="player-row">
                <span onClick={() => setEditing(p)}>
                  {p.name}
                  {p.cardNo && <small> · {p.cardNo}</small>}
                </span>
                {stats.get(p.id)?.darts ? (
                  <span className="avg-chip">{fmtAvg(average(stats.get(p.id)!.points, stats.get(p.id)!.darts))}</span>
                ) : null}
                <button
                  className="btn ghost danger small"
                  onClick={() => confirm(`Eliminare ${p.name}?`) && deletePlayer(p.id)}
                >
                  Elimina
                </button>
              </li>
            ),
          )}
        </ul>
        <button className="btn danger block spaced" onClick={remove}>
          Elimina squadra
        </button>
      </Page>
    </>
  );
}
