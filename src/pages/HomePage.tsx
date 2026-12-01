import { createMatch } from '../db';
import { matchTotals } from '../domain/rules';
import { useMatches } from '../hooks';
import { navigate } from '../router';
import { Empty, Header, Page } from '../components/Layout';

const STATUS_LABEL = { formazioni: 'Formazioni', in_corso: 'In corso', conclusa: 'Conclusa' } as const;

export default function HomePage() {
  const matches = useMatches();

  async function nuova() {
    const id = await createMatch();
    navigate(`/partita/${id}/dati`);
  }

  return (
    <>
      <Header
        title="Partite"
        actions={
          <>
            <a className="btn ghost" href="#/squadre">
              Squadre
            </a>
            <a className="btn ghost" href="#/statistiche">
              Medie
            </a>
            <a className="btn ghost" href="#/backup">
              Backup
            </a>
          </>
        }
      />
      <Page>
        <button className="btn primary block" onClick={nuova}>
          + Nuova partita
        </button>
        {matches && matches.length === 0 && <Empty>Nessuna partita. Crea prima le squadre, poi una nuova partita.</Empty>}
        <ul className="list">
          {matches?.map((m) => {
            const t = matchTotals(m);
            return (
              <li key={m.id}>
                <a href={`#/partita/${m.id}/${m.status === 'formazioni' ? 'formazioni' : 'risultati'}`} className="match-row">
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
                    <span className={`badge ${m.status}`}>{STATUS_LABEL[m.status]}</span>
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
