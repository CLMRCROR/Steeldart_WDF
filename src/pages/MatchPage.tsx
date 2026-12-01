import { useEffect, useRef, useState } from 'react';
import { db, deleteMatch, saveMatch } from '../db';
import type { Match } from '../domain/types';
import { matchTotals } from '../domain/rules';
import { navigate } from '../router';
import { Header, Page } from '../components/Layout';
import LineupTab from './match/LineupTab';
import ResultsTab from './match/ResultsTab';
import SheetTab from './match/SheetTab';
import InfoTab from './match/InfoTab';
import Scorer from './match/Scorer';
import MatchStatsTab from './match/MatchStatsTab';

const TABS = [
  ['dati', 'Dati'],
  ['formazioni', 'Formazioni'],
  ['risultati', 'Risultati'],
  ['foglio', 'Foglio'],
  ['medie', 'Medie'],
] as const;

export type UpdateMatch = (fn: (m: Match) => void) => void;

export default function MatchPage({ id, tab = 'dati', sub }: { id: string; tab?: string; sub?: string }) {
  // Copia locale come fonte di verità mentre la pagina è aperta: ogni modifica
  // viene salvata subito su IndexedDB.
  const [match, setMatch] = useState<Match | null | undefined>(undefined);
  const saving = useRef(Promise.resolve());

  useEffect(() => {
    let alive = true;
    db.matches.get(id).then((m) => alive && setMatch(m && !m.deleted ? m : null));
    return () => {
      alive = false;
    };
  }, [id]);

  const update: UpdateMatch = (fn) => {
    setMatch((prev) => {
      if (!prev) return prev;
      const next = structuredClone(prev);
      fn(next);
      saving.current = saving.current.then(() => saveMatch(next));
      return next;
    });
  };

  if (match === undefined) return null;
  if (match === null)
    return (
      <>
        <Header title="Partita" back="/" />
        <Page>
          <p className="empty">Partita non trovata.</p>
        </Page>
      </>
    );

  if (tab === 'segnapunti' && sub) return <Scorer match={match} gameId={sub} update={update} />;

  const t = matchTotals(match);
  const title = `${match.A.teamName || 'Squadra A'} – ${match.B.teamName || 'Squadra B'}`;

  async function remove() {
    if (confirm('Eliminare questa partita?')) {
      await deleteMatch(id);
      navigate('/');
    }
  }

  return (
    <>
      <Header
        title={title}
        back="/"
        actions={
          <button className="btn ghost danger" onClick={remove}>
            Elimina
          </button>
        }
      />
      <div className="scorebar">
        <div className={t.winner === 'A' ? 'win' : ''}>
          <small>{t.legs.A} legs</small>
          <span>{t.points.A}</span>
        </div>
        <div className="vs">{t.complete ? 'Finale' : 'Punti'}</div>
        <div className={t.winner === 'B' ? 'win' : ''}>
          <span>{t.points.B}</span>
          <small>{t.legs.B} legs</small>
        </div>
      </div>
      <nav className="tabs">
        {TABS.map(([key, label]) => (
          <a key={key} href={`#/partita/${id}/${key}`} className={tab === key ? 'active' : ''}>
            {label}
          </a>
        ))}
      </nav>
      <Page>
        {tab === 'dati' && <InfoTab match={match} update={update} />}
        {tab === 'formazioni' && <LineupTab match={match} update={update} />}
        {tab === 'risultati' && <ResultsTab match={match} update={update} />}
        {tab === 'foglio' && <SheetTab match={match} />}
        {tab === 'medie' && <MatchStatsTab match={match} />}
      </Page>
    </>
  );
}
