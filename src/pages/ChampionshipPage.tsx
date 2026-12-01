import { useEffect, useState } from 'react';
import { deleteChampionship, saveChampionship } from '../db';
import type { Championship, ChampionshipKind } from '../domain/types';
import { useChampionship, useCurrentUser, useTeams } from '../hooks';
import { canManageAll, canManageChampionship } from '../domain/permissions';
import { navigate } from '../router';
import { Empty, Header, Page } from '../components/Layout';
import { KIND_LABEL } from './ChampionshipsPage';
import { rememberChampionship } from '../components/ChampionshipSelect';

export default function ChampionshipPage({ id }: { id: string }) {
  const stored = useChampionship(id);
  const teams = (useTeams() ?? []).filter((t) => t.championshipId === id);
  const [c, setC] = useState<Championship | null>(null);
  const [gironiText, setGironiText] = useState('');
  const me = useCurrentUser() ?? null;

  useEffect(() => {
    if (stored && !c) {
      setC(stored);
      setGironiText(stored.gironi.join(', '));
    }
  }, [stored, c]);

  if (stored === undefined) return null;
  if (!stored || stored.deleted || !c)
    return (
      <>
        <Header title="Campionato" back="/campionati" />
        <Page>
          <Empty>Campionato non trovato.</Empty>
        </Page>
      </>
    );

  // salvataggio immediato di ogni modifica
  const change = (patch: Partial<Championship>) => {
    const next = { ...c, ...patch };
    setC(next);
    saveChampionship(next);
  };

  async function remove() {
    if (teams.length) {
      alert('Prima sposta o elimina le squadre iscritte a questo campionato.');
      return;
    }
    if (confirm(`Eliminare il campionato "${c!.name}"?`)) {
      await deleteChampionship(id);
      navigate('/campionati');
    }
  }

  return (
    <>
      <Header title={c.name || 'Campionato'} back="/campionati" />
      <Page>
        <fieldset className="form plain" disabled={!canManageChampionship(me, c)}>
          <label className="field">
            <span>Nome</span>
            <input value={c.name} onChange={(e) => change({ name: e.target.value })} />
          </label>
          <div className="grid2">
            <label className="field">
              <span>Tipo</span>
              <select value={c.kind} onChange={(e) => change({ kind: e.target.value as ChampionshipKind })}>
                {Object.entries(KIND_LABEL).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Stagione</span>
              <input value={c.season} onChange={(e) => change({ season: e.target.value })} />
            </label>
            <label className="field">
              <span>{c.kind === 'regionale' ? 'Regione (fase regionale)' : 'Fase / area'}</span>
              <input value={c.area} onChange={(e) => change({ area: e.target.value })} placeholder="Es. Lombardia" />
            </label>
            <label className="field">
              <span>Gironi (separati da virgola)</span>
              <input
                value={gironiText}
                placeholder="Es. A, B"
                onChange={(e) => {
                  setGironiText(e.target.value);
                  change({
                    gironi: e.target.value
                      .split(',')
                      .map((g) => g.trim())
                      .filter(Boolean),
                  });
                }}
              />
            </label>
          </div>

          <fieldset className="card spaced">
            <legend>Punti in classifica</legend>
            <label className="check">
              <input
                type="radio"
                checked={c.standings.mode === 'vittorie'}
                onChange={() => change({ standings: { ...c.standings, mode: 'vittorie' } })}
              />
              Punti per vittoria / sconfitta
            </label>
            {c.standings.mode === 'vittorie' && (
              <div className="grid2 indent">
                <label className="field">
                  <span>Punti vittoria</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={c.standings.win}
                    onChange={(e) => change({ standings: { ...c.standings, win: Number(e.target.value) || 0 } })}
                  />
                </label>
                <label className="field">
                  <span>Punti sconfitta</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={c.standings.loss}
                    onChange={(e) => change({ standings: { ...c.standings, loss: Number(e.target.value) || 0 } })}
                  />
                </label>
              </div>
            )}
            <label className="check">
              <input
                type="radio"
                checked={c.standings.mode === 'punti_partita'}
                onChange={() => change({ standings: { ...c.standings, mode: 'punti_partita' } })}
              />
              Somma dei punti del foglio partita (es. 6–3 → 6 punti)
            </label>
            <p className="hint small">
              A parità di punti: differenza punti partita, poi differenza legs, poi legs vinte.
            </p>
            <label className="check">
              <input
                type="checkbox"
                checked={!!c.onlyValidated}
                onChange={(e) => change({ onlyValidated: e.target.checked })}
              />
              Conta solo le partite convalidate dall'organizzatore
            </label>
          </fieldset>
        </fieldset>

        <h2>Squadre iscritte ({teams.length})</h2>
        {teams.length === 0 && <Empty>Nessuna squadra iscritta.</Empty>}
        <ul className="list">
          {teams.map((t) => (
            <li key={t.id}>
              <a href={`#/squadre/${t.id}`} className="row-link">
                <span>
                  {t.name}
                  {t.girone && <small className="muted"> · girone {t.girone}</small>}
                </span>
                <span className="chev">›</span>
              </a>
            </li>
          ))}
        </ul>
        {canManageChampionship(me, c) && (
          <a className="btn block" href="#/squadre" onClick={() => rememberChampionship(id)}>
            + Iscrivi una squadra
          </a>
        )}
        <a className="btn block spaced" href="#/classifiche" onClick={() => rememberChampionship(id)}>
          🏆 Classifiche
        </a>
        {canManageAll(me) && (
          <button className="btn danger block spaced" onClick={remove}>
            Elimina campionato
          </button>
        )}
      </Page>
    </>
  );
}
