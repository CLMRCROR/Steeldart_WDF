import { useState } from 'react';
import { deletePlayer, deleteTeam, savePlayer, saveTeam } from '../db';
import { useChampionships, useCurrentUser, useMatches, usePlayers, useTeam, useUsers } from '../hooks';
import { canEditRoster, canManageTeam } from '../domain/permissions';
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
  const championships = useChampionships() ?? [];
  const me = useCurrentUser() ?? null;
  const captains = (useUsers() ?? []).filter((u) => u.role === 'capitano' && u.teamId === id);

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
          canManageTeam(me, team) && (
            <button className="btn ghost" onClick={rename}>
              Rinomina
            </button>
          )
        }
      />
      <Page>
        <p className="small">
          Capitan{captains.length === 1 ? 'o' : 'i'}:{' '}
          {captains.length ? (
            captains.map((c) => c.name).join(', ')
          ) : (
            <span className="muted">
              nessuno — si assegna in <a href="#/profilo">Profilo → Utenti</a>
            </span>
          )}
        </p>
        <fieldset className="plain" disabled={!canManageTeam(me, team)}>
          {!team.championshipId && (
            <p className="banner warn">Questa squadra non è iscritta a nessun campionato: sceglilo qui sotto.</p>
          )}
          <div className="grid2 cols2">
            <label className="field">
              <span>Campionato</span>
              <select
                value={team.championshipId ?? ''}
                onChange={(e) => saveTeam({ id, name: team.name, championshipId: e.target.value || undefined })}
              >
                <option value="">— nessuno —</option>
                {championships.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {c.season}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Girone</span>
              <select
                value={team.girone ?? ''}
                onChange={(e) => saveTeam({ id, name: team.name, girone: e.target.value })}
              >
                <option value="">—</option>
                {[
                  ...new Set([
                    ...(championships.find((c) => c.id === team.championshipId)?.gironi ?? []),
                    ...(team.girone ? [team.girone] : []),
                  ]),
                ].map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </fieldset>
        <fieldset className="plain" disabled={!canEditRoster(me, team)}>
          <h2>
            Giocatori ({players?.length ?? 0}) <small className="muted">· media a 3 freccette</small>
          </h2>
          {canEditRoster(me, team) && (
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
          )}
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
                  <span onClick={() => canEditRoster(me, team) && setEditing(p)}>
                    {p.name}
                    {p.cardNo && <small> · {p.cardNo}</small>}
                  </span>
                  {stats.get(p.id)?.darts ? (
                    <span className="avg-chip">{fmtAvg(average(stats.get(p.id)!.points, stats.get(p.id)!.darts))}</span>
                  ) : null}
                  {canEditRoster(me, team) && (
                    <button
                      className="btn ghost danger small"
                      onClick={() => confirm(`Eliminare ${p.name}?`) && deletePlayer(p.id)}
                    >
                      Elimina
                    </button>
                  )}
                </li>
              ),
            )}
          </ul>
        </fieldset>
        {canManageTeam(me, team) && (
          <button className="btn danger block spaced" onClick={remove}>
            Elimina squadra
          </button>
        )}
      </Page>
    </>
  );
}
