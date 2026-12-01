import { average, checkoutPct, fmtAvg, fmtPct, type PlayerStats } from '../domain/stats';

/** Tabella delle statistiche per giocatore, ordinata per media */
export default function StatsTable({
  stats,
  nameOf,
  compact = false,
  only,
}: {
  stats: Map<string, PlayerStats>;
  nameOf: (id: string) => string;
  compact?: boolean;
  /** limita ai giocatori indicati */
  only?: Set<string>;
}) {
  const rows = [...stats.values()]
    .filter((s) => !only || only.has(s.playerId))
    .sort((a, b) => (average(b.points, b.darts) ?? -1) - (average(a.points, a.darts) ?? -1));

  if (rows.length === 0) return <p className="hint">Nessun dato.</p>;

  return (
    <div className="table-wrap">
      <table className="stats">
        <thead>
          <tr>
            <th>Giocatore</th>
            <th title="Media a 3 freccette">Media</th>
            <th title="Media delle prime 9 freccette di ogni leg">First 9</th>
            <th>180</th>
            <th>140+</th>
            <th>100+</th>
            <th title="Chiusure riuscite / freccette tirate al doppio">Chiusure %</th>
            <th title="Chiusura più alta">Chius. max</th>
            <th title="Leg vinta con meno freccette">Best leg</th>
            <th title="Legs vinte / giocate">Legs</th>
            {!compact && <th title="Incontri vinti / giocati">Incontri</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.playerId}>
              <td className="name">{nameOf(s.playerId)}</td>
              <td className="strong">{fmtAvg(average(s.points, s.darts))}</td>
              <td>{fmtAvg(average(s.first9Points, s.first9Darts))}</td>
              <td>{s.n180 || ''}</td>
              <td>{s.n140 || ''}</td>
              <td>{s.n100 || ''}</td>
              <td>
                {s.doubleDarts > 0 && (
                  <>
                    {fmtPct(checkoutPct(s))} <small className="muted">{s.checkouts}/{s.doubleDarts}</small>
                  </>
                )}
              </td>
              <td>{s.highestCheckout || ''}</td>
              <td>{s.bestLeg ?? ''}</td>
              <td>
                {s.legsWon}/{s.legsPlayed}
              </td>
              {!compact && (
                <td>
                  {s.gamesWon}/{s.gamesPlayed}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
