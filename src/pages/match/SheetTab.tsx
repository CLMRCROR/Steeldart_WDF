import { gamePlayers, gameSlot, gameWinner, matchTotals, slotLabel } from '../../domain/rules';
import type { Block, Game, Match } from '../../domain/types';
import { usePlayerNames } from '../../hooks';
import { fmtWhen } from './ApprovalPanel';

/** Riproduzione del foglio partita ufficiale, stampabile / salvabile in PDF */
export default function SheetTab({ match }: { match: Match }) {
  const nameOf = usePlayerNames();
  const t = matchTotals(match);
  const games = (b: Block) => match.games.filter((g) => g.block === b);
  const legs = (g: Game, side: 'A' | 'B') => {
    const v = side === 'A' ? g.legsA : g.legsB;
    return v == null ? '' : v;
  };
  const cls = (g: Game, side: 'A' | 'B') => (gameWinner(g) === side ? 'num win' : 'num');
  const names = (g: Game, side: 'A' | 'B') => gamePlayers(match, g, side).map((p) => nameOf(p));
  const subMark = (g: Game, side: 'A' | 'B') => ((side === 'A' ? g.overrideA : g.overrideB)?.length ? ' *' : '');
  const hasSubs = match.games.some((g) => g.overrideA?.length || g.overrideB?.length);

  return (
    <>
      <div className="no-print sheet-tools">
        <button className="btn primary" onClick={() => window.print()}>
          Stampa / Salva PDF
        </button>
      </div>
      <div className="sheet">
        <div className="sheet-title">
          <div>CAMPIONATO ITALIANO A SQUADRE</div>
          <div>Disciplina Steel Darts FIGeST</div>
        </div>
        <table className="sheet-meta">
          <tbody>
            <tr>
              <th>Fase regionale</th>
              <td>{match.faseRegionale}</td>
              <th>Girone</th>
              <td>{match.girone}</td>
            </tr>
            <tr>
              <th>Data</th>
              <td>{match.data && new Date(match.data).toLocaleDateString('it-IT')}</td>
              <th>Giornata</th>
              <td>{match.giornata}</td>
            </tr>
          </tbody>
        </table>

        <table className="sheet-table">
          <tbody>
            <tr className="teams">
              <th>Squadra</th>
              <td colSpan={2}>{match.A.teamName}</td>
              <td colSpan={2}>{match.B.teamName}</td>
              <th>Squadra</th>
            </tr>

            <tr className="section">
              <td colSpan={2}>best of 7</td>
              <td colSpan={2}>SINGOLI</td>
              <td colSpan={2}>best of 7</td>
            </tr>
            {games('singoli').map((g) => (
              <tr key={g.id}>
                <th>Singolo</th>
                <td>
                  {names(g, 'A')[0]}
                  {subMark(g, 'A')}
                </td>
                <td className={cls(g, 'A')}>{legs(g, 'A')}</td>
                <td className={cls(g, 'B')}>{legs(g, 'B')}</td>
                <td>
                  {names(g, 'B')[0]}
                  {subMark(g, 'B')}
                </td>
                <th>Singolo</th>
              </tr>
            ))}
            <tr className="subtotal">
              <td colSpan={2}>Punteggio singoli</td>
              <td className="num">{t.singoli.A}</td>
              <td className="num">{t.singoli.B}</td>
              <td colSpan={2}>(ogni singolo vinto 1 pt.)</td>
            </tr>

            <tr className="section">
              <td colSpan={2}>best of 7</td>
              <td colSpan={2}>DOPPI</td>
              <td colSpan={2}>best of 7</td>
            </tr>
            {games('doppi').map((g) => (
              <tr key={g.id}>
                <th>Doppio</th>
                <td>
                  {names(g, 'A').join(' / ')}
                  {subMark(g, 'A')}
                </td>
                <td className={cls(g, 'A')}>{legs(g, 'A')}</td>
                <td className={cls(g, 'B')}>{legs(g, 'B')}</td>
                <td>
                  {names(g, 'B').join(' / ')}
                  {subMark(g, 'B')}
                </td>
                <th>Doppio</th>
              </tr>
            ))}
            <tr className="subtotal">
              <td colSpan={2}>Punteggio doppi</td>
              <td className="num">{t.doppi.A}</td>
              <td className="num">{t.doppi.B}</td>
              <td colSpan={2}>(ogni doppio vinto 1 pt.)</td>
            </tr>

            <tr className="section">
              <td colSpan={2}>best of 3</td>
              <td colSpan={2}>TEAM</td>
              <td colSpan={2}>best of 3</td>
            </tr>
            {[0, 1, 2].map((i) => (
              <tr key={i}>
                <th>{slotLabel('A', i)}</th>
                <td colSpan={2}>{nameOf(match.A.lineup.team[i])}</td>
                <td colSpan={2}>{nameOf(match.B.lineup.team[i])}</td>
                <th>{slotLabel('B', i)}</th>
              </tr>
            ))}
            {games('team').map((g) => (
              <tr key={g.id} className="team-game">
                <th>{slotLabel('A', gameSlot(g, 'A'))}</th>
                <td>
                  {names(g, 'A')[0]}
                  {subMark(g, 'A')}
                </td>
                <td className={cls(g, 'A')}>{legs(g, 'A')}</td>
                <td className={cls(g, 'B')}>{legs(g, 'B')}</td>
                <td>
                  {names(g, 'B')[0]}
                  {subMark(g, 'B')}
                </td>
                <th>{slotLabel('B', gameSlot(g, 'B'))}</th>
              </tr>
            ))}
            <tr className="subtotal">
              <td colSpan={2}>Risultato team</td>
              <td className="num">{t.team.A}</td>
              <td className="num">{t.team.B}</td>
              <td colSpan={2}>team</td>
            </tr>
            <tr className="subtotal">
              <td colSpan={2}>Punteggio team</td>
              <td className="num">{t.teamPoints?.A ?? ''}</td>
              <td className="num">{t.teamPoints?.B ?? ''}</td>
              <td colSpan={2}>(9:0 8:1 7:2) 3-0 pt. – (6:3 5:4) 2-1 pt.</td>
            </tr>

            <tr className="final">
              <td className="num">{t.legs.A}</td>
              <td>LEGS / RISULTATO FINALE</td>
              <td className="num big">{t.points.A}</td>
              <td className="num big">{t.points.B}</td>
              <td>RISULTATO FINALE / LEGS</td>
              <td className="num">{t.legs.B}</td>
            </tr>

            <tr className="section">
              <td colSpan={2}>Possono entrare entrambe in qualsiasi momento</td>
              <td colSpan={2}>RISERVE</td>
              <td colSpan={2}>Possono entrare entrambe in qualsiasi momento</td>
            </tr>
            {[0, 1].map((i) => (
              <tr key={i}>
                <th>Riserva</th>
                <td colSpan={2}>{nameOf(match.A.lineup.riserve[i])}</td>
                <td colSpan={2}>{nameOf(match.B.lineup.riserve[i])}</td>
                <th>Riserva</th>
              </tr>
            ))}
            <tr className="captains">
              {(['A', 'B'] as const).map((side) => (
                <td colSpan={3} key={side}>
                  <div>IL CAPITANO</div>
                  <div className="sign">{match[side].captain}</div>
                  {match.approval?.[side] && (
                    <div className="digital">
                      ✓ Confermato digitalmente da {match.approval[side]!.name} il {fmtWhen(match.approval[side]!.at)}
                    </div>
                  )}
                </td>
              ))}
            </tr>
            {match.approval?.validated && (
              <tr className="captains">
                <td colSpan={6} className="digital">
                  ✓ Risultato convalidato da {match.approval.validated.name} il {fmtWhen(match.approval.validated.at)}
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {hasSubs && <p className="footnote">* giocatore entrato come riserva</p>}
      </div>
    </>
  );
}
