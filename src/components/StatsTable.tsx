import { average, checkoutPct, fmtAvg, fmtPct, type PlayerStats } from '../domain/stats';

/**
 * Tabella delle statistiche per giocatore.
 * Con `rows` mostra le righe nell'ordine dato (classifica), altrimenti ordina per media.
 */
export default function StatsTable({
  stats,
  rows: given,
  nameOf,
  teamOf,
  compact = false,
  rank = false,
  only,
}: {
  stats?: Map<string, PlayerStats>;
  rows?: PlayerStats[];
  nameOf: (id: string) => string;
  /** nome della squadra del giocatore (colonna Squadra) */
  teamOf?: (id: string) => string;
  /** versione ridotta per il segnapunti: legs dal segnapunti, niente incontri */
  compact?: boolean;
  /** colonna posizione */
  rank?: boolean;
  /** limita ai giocatori indicati */
  only?: Set<string>;
}) {
  const rows =
    given ??
    [...(stats?.values() ?? [])]
      .filter((s) => !only || only.has(s.playerId))
      .sort((a, b) => (average(b.points, b.darts) ?? -1) - (average(a.points, a.darts) ?? -1));

  if (rows.length === 0) return <p className="hint">Nessun dato.</p>;

  return (
    <div className="table-wrap">
      <table className="stats">
        <thead>
          <tr>
            {rank && <th>#</th>}
            <th className="name-h">Giocatore</th>
            {teamOf && <th className="left">Squadra</th>}
            {!compact && <th title="Incontri vinti / giocati">Incontri</th>}
            {!compact && <th title="Percentuale incontri vinti">% V</th>}
            <th title={compact ? 'Legs vinte / giocate' : 'Legs vinte – perse'}>Legs</th>
            <th title="Media a 3 freccette">Media</th>
            <th title="Media delle prime 9 freccette di ogni leg">First 9</th>
            <th title="Chiusure riuscite / freccette tirate al doppio">Chiusure %</th>
            <th>180</th>
            <th>140+</th>
            <th>100+</th>
            <th title="Chiusura più alta">Chius. max</th>
            <th title="Leg vinta con meno freccette">Best leg</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s, i) => (
            <tr key={s.playerId}>
              {rank && <td className="rank">{i + 1}</td>}
              <td className="name">{nameOf(s.playerId)}</td>
              {teamOf && <td className="left muted">{teamOf(s.playerId)}</td>}
              {!compact && (
                <td className="strong">
                  {s.gamesWon}/{s.gamesPlayed}
                </td>
              )}
              {!compact && <td>{s.gamesPlayed ? fmtPct((s.gamesWon / s.gamesPlayed) * 100) : '–'}</td>}
              <td>{compact ? `${s.legsWon}/${s.legsPlayed}` : `${s.legsFor}–${s.legsAgainst}`}</td>
              <td className={compact ? 'strong' : ''}>{fmtAvg(average(s.points, s.darts))}</td>
              <td>{fmtAvg(average(s.first9Points, s.first9Darts))}</td>
              <td>
                {s.doubleDarts > 0 && (
                  <>
                    {fmtPct(checkoutPct(s))}{' '}
                    <small className="muted">
                      {s.checkouts}/{s.doubleDarts}
                    </small>
                  </>
                )}
              </td>
              <td>{s.n180 || ''}</td>
              <td>{s.n140 || ''}</td>
              <td>{s.n100 || ''}</td>
              <td>{s.highestCheckout || ''}</td>
              <td>{s.bestLeg ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
