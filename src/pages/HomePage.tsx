import { createMatch } from '../db';
import { matchTotals } from '../domain/rules';
import { useChampionships, useCurrentUser, useMatches } from '../hooks';
import { APPROVAL_LABEL, approvalState } from '../domain/approval';
import { canCreateMatch } from '../domain/permissions';
import { useState } from 'react';
import ChampionshipSelect, { rememberedChampionship } from '../components/ChampionshipSelect';
import { navigate } from '../router';
import { Empty, Header, Page } from '../components/Layout';

const STATUS_LABEL = { formazioni: 'Formazioni', in_corso: 'In corso', conclusa: 'Conclusa' } as const;

export default function HomePage() {
  const all = useMatches();
  const championships = useChampionships();
  const [champ, setChamp] = useState(rememberedChampionship);
  const matches = all?.filter((m) => !champ || m.championshipId === champ);
  const me = useCurrentUser();

  async function nuova() {
    if (!champ) {
      alert('Scegli prima il campionato della partita.');
      return;
    }
    const id = await createMatch(champ, me?.id);
    navigate(`/partita/${id}/dati`);
  }

  return (
    <>
      <Header title="Partite" />
      <Page nav>
        {championships && championships.length === 0 ? (
          <div className="banner">
            <b>Benvenuto!</b> Per iniziare: <a href="#/campionati">crea il campionato</a>, poi iscrivi le squadre con i
            giocatori e infine crea la partita. Oppure importa un file dalla sezione <a href="#/profilo">Profilo</a>.
          </div>
        ) : (
          <>
            <ChampionshipSelect value={champ} onChange={setChamp} allowAll />
            {canCreateMatch(me ?? null, champ) && (
              <button className="btn primary block spaced" onClick={nuova}>
                + Nuova partita
              </button>
            )}
          </>
        )}
        {matches && matches.length === 0 && championships?.length !== 0 && <Empty>Nessuna partita.</Empty>}
        <ul className="list">
          {matches?.map((m) => {
            const t = matchTotals(m);
            return (
              <li key={m.id}>
                <a
                  href={`#/partita/${m.id}/${m.status === 'formazioni' ? 'formazioni' : 'risultati'}`}
                  className="match-row"
                >
                  <div className="match-teams">
                    <span className={t.winner === 'A' ? 'win' : ''}>{m.A.teamName || 'Squadra A'}</span>
                    <strong className="score">
                      {t.points.A} – {t.points.B}
                    </strong>
                    <span className={t.winner === 'B' ? 'win' : ''}>{m.B.teamName || 'Squadra B'}</span>
                  </div>
                  <div className="meta">
                    {new Date(m.data).toLocaleDateString('it-IT')}
                    {m.giornata && ` · Giornata ${m.giornata}`}
                    {m.girone && ` · Girone ${m.girone}`}
                    {m.status === 'conclusa' ? (
                      <span className={`badge ap-${approvalState(m)}`}>{APPROVAL_LABEL[approvalState(m)]}</span>
                    ) : (
                      <span className={`badge ${m.status}`}>{STATUS_LABEL[m.status]}</span>
                    )}
                  </div>
                </a>
              </li>
            );
          })}
        </ul>
      </Page>
    </>
  );
}
