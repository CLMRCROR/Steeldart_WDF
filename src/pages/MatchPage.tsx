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
import ApprovalPanel from './match/ApprovalPanel';
import { useCurrentUser } from '../hooks';
import { canDeleteMatch, canEditMatch } from '../domain/permissions';
import { APPROVAL_LABEL, approvalState, isLocked } from '../domain/approval';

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
  const me = useCurrentUser();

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

  if (match === undefined || me === undefined) return null;
  if (match === null)
    return (
      <>
        <Header title="Partita" back="/" />
        <Page>
          <p className="empty">Partita non trovata.</p>
        </Page>
      </>
    );

  const canEdit = canEditMatch(me, match);
  const locked = isLocked(match);

  if (tab === 'segnapunti' && sub) {
    if (canEdit) return <Scorer match={match} gameId={sub} update={update} />;
    return (
      <>
        <Header title="Segnapunti" back={`/partita/${id}/risultati`} />
        <Page>
          <p className="banner warn">
            {locked
              ? 'Il risultato è già stato confermato: il segnapunti non è più disponibile.'
              : 'Non hai i permessi per segnare questa partita.'}
          </p>
        </Page>
      </>
    );
  }

  const t = matchTotals(match);
  const state = approvalState(match);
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
          canDeleteMatch(me, match) && (
            <button className="btn ghost danger" onClick={remove}>
              Elimina
            </button>
          )
        }
      />
      <div className="scorebar">
        <div className={t.winner === 'A' ? 'win' : ''}>
          <small>{t.legs.A} legs</small>
          <span>{t.points.A}</span>
        </div>
        <div className="vs">
          {t.complete ? 'Finale' : 'Punti'}
          {state !== 'in_corso' && <span className={`badge ap-${state}`}>{APPROVAL_LABEL[state]}</span>}
        </div>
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
        {!canEdit && ['dati', 'formazioni', 'risultati'].includes(tab) && (
          <p className="banner warn small">
            {locked ? (
              <>
                🔒 Risultato confermato: la partita non è più modificabile. Per correggerla, chi ha confermato può
                ritirare la conferma oppure l'organizzatore può riaprirla (scheda{' '}
                <a href={`#/partita/${id}/foglio`}>Foglio</a>).
              </>
            ) : me ? (
              'Sola lettura: puoi modificare solo le partite della tua squadra.'
            ) : (
              'Sola lettura.'
            )}
          </p>
        )}
        <fieldset className="plain" disabled={!canEdit}>
          {tab === 'dati' && <InfoTab match={match} update={update} />}
          {tab === 'formazioni' && <LineupTab match={match} update={update} />}
          {tab === 'risultati' && <ResultsTab match={match} update={update} canEdit={canEdit} />}
        </fieldset>
        {tab === 'foglio' && (
          <>
            <ApprovalPanel match={match} me={me} update={update} />
            <SheetTab match={match} />
          </>
        )}
        {tab === 'medie' && <MatchStatsTab match={match} />}
      </Page>
    </>
  );
}
