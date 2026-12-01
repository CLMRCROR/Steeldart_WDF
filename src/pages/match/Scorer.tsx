import { useCallback, useEffect, useState } from 'react';
import {
  addVisit,
  checkoutHint,
  currentLeg,
  doubleAttemptsRange,
  evaluateVisit,
  type VisitOptions,
  type VisitOutcome,
  gameOver,
  legsWon,
  nextThrower,
  remaining,
  sideToThrow,
  undoVisit,
} from '../../domain/darts';
import { BLOCK_LABEL, gamePlayers, legsToWin } from '../../domain/rules';
import { checkoutPct, fmtAvg, fmtPct, gameStats, sideAverage, sideCheckouts } from '../../domain/stats';
import type { Game, Match, PlayerId, SideKey, Visit } from '../../domain/types';
import { usePlayerNames } from '../../hooks';
import type { UpdateMatch } from '../MatchPage';
import { gameTitle } from './ResultsTab';
import StatsTable from '../../components/StatsTable';

/** Domanda in sospeso dopo l'inserimento di un punteggio */
interface Pending {
  score: number;
  opts: VisitOptions;
  outcome: VisitOutcome;
  step: 'darts' | 'double';
  choices: number[];
  disabled?: (n: number) => boolean;
}

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

const QUICK = [26, 41, 45, 60, 81, 85, 100, 140, 180];

/** Segnapunti 501 double out per un incontro del foglio */
export default function Scorer({ match, gameId, update }: { match: Match; gameId: string; update: UpdateMatch }) {
  const nameOf = usePlayerNames();
  const game = match.games.find((g) => g.id === gameId);
  const [input, setInput] = useState('');
  const [pending, setPending] = useState<Pending | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showStats, setShowStats] = useState(false);

  useWakeLock();

  const players: Record<SideKey, (PlayerId | null)[]> = game
    ? { A: gamePlayers(match, game, 'A'), B: gamePlayers(match, game, 'B') }
    : { A: [], B: [] };

  // vista della leg corrente (su una copia, senza salvare)
  const view: Game | undefined = game && structuredClone(game);
  const leg = view ? currentLeg(view) : null;
  const winner = game ? gameOver(game) : null;
  const toThrow = leg ? sideToThrow(leg) : null;

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((t) => (t === msg ? null : t)), 1800);
  };

  const mutate = useCallback(
    (fn: (g: Game) => void) =>
      update((m) => {
        const g = m.games.find((x) => x.id === gameId)!;
        fn(g);
      }),
    [update, gameId],
  );

  const submit = useCallback(
    (score: number, opts: VisitOptions = {}) => {
      if (!leg || !toThrow) return;
      const rem = remaining(leg, toThrow);
      const outcome: VisitOutcome = opts.bust ? { kind: 'bust' } : evaluateVisit(rem, score);
      if (outcome.kind === 'invalid') {
        flash(outcome.message);
        return;
      }
      // 1) chiusura: freccette usate
      if (outcome.kind === 'checkout' && opts.darts == null) {
        const min = outcome.minDarts;
        setPending({ score, opts, outcome, step: 'darts', choices: [1, 2, 3], disabled: (n) => n < min });
        return;
      }
      // 2) freccette al doppio (solo se il residuo permetteva un tiro al doppio)
      const r = doubleAttemptsRange(rem, score, outcome, opts.darts);
      if (opts.dartsAtDouble == null && r.max > r.min) {
        setPending({ score, opts, outcome, step: 'double', choices: range(r.min, r.max) });
        return;
      }
      if (outcome.kind === 'bust') flash('Sballato!');
      mutate((g) => addVisit(g, players, score, { ...opts, dartsAtDouble: opts.dartsAtDouble ?? r.min }));
      setInput('');
      setPending(null);
    },
    [leg, toThrow, mutate, players],
  );

  const answer = useCallback(
    (n: number) => {
      if (!pending || pending.disabled?.(n) || !pending.choices.includes(n)) return;
      submit(
        pending.score,
        pending.step === 'darts' ? { ...pending.opts, darts: n } : { ...pending.opts, dartsAtDouble: n },
      );
    },
    [pending, submit],
  );

  const press = useCallback(
    (key: string) => {
      if (key === 'ok') {
        if (input !== '') submit(Number(input));
        return;
      }
      if (key === 'del') {
        setInput((v) => v.slice(0, -1));
        return;
      }
      setInput((v) => {
        const next = (v + key).replace(/^0+(?=\d)/, '');
        return Number(next) > 180 ? v : next;
      });
    },
    [input, submit],
  );

  // tastiera fisica (tablet con tastiera / PC)
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (pending) {
        if (/^\d$/.test(e.key)) answer(Number(e.key));
        else if (e.key === 'Escape') setPending(null);
        return;
      }
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === 'Enter') press('ok');
      else if (e.key === 'Backspace') press('del');
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [press, pending, answer]);

  if (!game || !view) return <p className="empty">Incontro non trovato.</p>;

  const won = legsWon(game);
  const legNo = view.legs?.length ?? 1;
  const back = `#/partita/${match.id}/risultati`;
  const legStarted = (leg?.visits.length ?? 0) > 0;
  const isDoubles = game.block === 'doppi';
  const names = (ids: (PlayerId | null)[]) => ids.map((p) => nameOf(p) || '—').join(' / ');

  const panel = (side: SideKey) => {
    const rem = leg ? remaining(leg, side) : 0;
    const active = toThrow === side;
    const sideVisits = leg?.visits.filter((v) => v.side === side) ?? [];
    const last = sideVisits[sideVisits.length - 1];
    const thrower = leg ? nextThrower(leg, side, players[side]) : null;
    const hint = active && rem <= 170 ? checkoutHint(rem) : null;
    return (
      <div className={`sc-panel ${active ? 'active' : ''} ${winner === side ? 'winner' : ''}`}>
        <div className="sc-team">{match[side].teamName || `Squadra ${side}`}</div>
        <div className="sc-players">
          {players[side].map((p, i) => (
            <span key={i} className={isDoubles && p === thrower && !winner ? 'next' : ''}>
              {nameOf(p) || '—'}
            </span>
          ))}
        </div>
        <div className="sc-remaining">{winner ? won[side] : rem}</div>
        <div className="sc-legs">
          {Array.from({ length: legsToWin(game.bestOf) }, (_, i) => (
            <span key={i} className={i < won[side] ? 'on' : ''} />
          ))}
        </div>
        <div className="sc-info">
          <span>Media {fmtAvg(sideAverage(game, side))}</span>
          {sideCheckouts(game, side).doubleDarts > 0 && (
            <span>
              Chiusure {fmtPct(checkoutPct(sideCheckouts(game, side)))} ({sideCheckouts(game, side).checkouts}/
              {sideCheckouts(game, side).doubleDarts})
            </span>
          )}
          <span>{sideVisits.reduce((s, v) => s + v.darts, 0)} fr.</span>
          {last && <span>Ultimo {last.bust ? 'SB' : last.score}</span>}
        </div>
        <div className="sc-hint">{hint ?? ' '}</div>
      </div>
    );
  };

  return (
    <div className="scorer">
      <header className="sc-top">
        <a href={back} className="back" aria-label="Indietro">
          ‹
        </a>
        <div className="sc-title">
          <b>
            {BLOCK_LABEL[game.block]} · {gameTitle(game)}
          </b>
          <small>
            501 double out · best of {game.bestOf} · {winner ? 'concluso' : `leg ${legNo}`}
          </small>
        </div>
        <button className="btn ghost small" onClick={() => setShowStats(true)}>
          Medie
        </button>
      </header>

      <div className="sc-panels">
        {panel('A')}
        {panel('B')}
      </div>

      {leg && legStarted && !winner && <VisitLog visits={leg.visits} />}

      {!legStarted && !winner && leg && (
        <div className="sc-setup">
          <div className="sc-setup-row">
            <span>Inizia</span>
            <div className="segmented">
              {(['A', 'B'] as const).map((s) => (
                <button
                  key={s}
                  className={leg.starter === s ? 'active' : ''}
                  onClick={() => mutate((g) => void (currentLeg(g)!.starter = s))}
                >
                  {names(players[s])}
                </button>
              ))}
            </div>
          </div>
          {isDoubles &&
            (['A', 'B'] as const).map((s) => (
              <div key={s} className="sc-setup-row">
                <span>Ordine {match[s].teamName || s}</span>
                <button
                  className="btn ghost small"
                  onClick={() =>
                    mutate((g) => {
                      const l = currentLeg(g)!;
                      if (s === 'A') l.swapA = !l.swapA;
                      else l.swapB = !l.swapB;
                    })
                  }
                >
                  {names(
                    s === 'A'
                      ? leg.swapA
                        ? [...players.A].reverse()
                        : players.A
                      : leg.swapB
                        ? [...players.B].reverse()
                        : players.B,
                  )}{' '}
                  ⇄
                </button>
              </div>
            ))}
        </div>
      )}

      {winner ? (
        <div className="sc-over">
          <div className="sc-over-title">
            {names(players[winner])} vince {won.A}–{won.B}
          </div>
          <StatsTable stats={gameStats(game)} nameOf={nameOf} compact />
          <div className="sc-over-actions">
            <button className="btn" onClick={() => mutate((g) => void undoVisit(g))}>
              Annulla ultima visita
            </button>
            <a className="btn primary" href={back}>
              Torna ai risultati
            </a>
          </div>
        </div>
      ) : (
        <>
          <div className="sc-input">
            <span className="sc-thrower">
              {toThrow && (nameOf(leg && nextThrower(leg, toThrow, players[toThrow])) || match[toThrow].teamName)}
            </span>
            <span className={`sc-value ${input ? '' : 'placeholder'}`}>{input || 'Punteggio'}</span>
            {input && leg && toThrow && (
              <span className="sc-after">resta {remaining(leg, toThrow) - Number(input)}</span>
            )}
          </div>
          <div className="sc-quick">
            {QUICK.map((q) => (
              <button key={q} onClick={() => submit(q)}>
                {q}
              </button>
            ))}
          </div>
          <div className="sc-keypad">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((k) => (
              <button key={k} onClick={() => press(k)}>
                {k}
              </button>
            ))}
            <button className="fn" onClick={() => press('del')} disabled={!input}>
              ⌫
            </button>
            <button onClick={() => press('0')}>0</button>
            <button className="ok" onClick={() => (input ? press('ok') : submit(0))}>
              {input ? 'OK' : 'No score'}
            </button>
            <button className="fn bust" onClick={() => submit(0, { bust: true })}>
              Sballato
            </button>
            <button className="fn" onClick={() => leg && toThrow && setInput(String(remaining(leg, toThrow)))}>
              Chiusura
            </button>
            <button className="fn" onClick={() => mutate((g) => void undoVisit(g))}>
              ↶ Visita
            </button>
          </div>
        </>
      )}

      {pending && (
        <div className="dialog-backdrop" onClick={() => setPending(null)}>
          <div className="dialog" onClick={(e) => e.stopPropagation()}>
            <h3>
              {pending.step === 'darts'
                ? `Chiusura ${pending.score}! Freccette usate?`
                : pending.outcome.kind === 'checkout'
                  ? 'Quante freccette al doppio?'
                  : `${pending.outcome.kind === 'bust' ? 'Sballato. ' : ''}Freccette tirate al doppio?`}
            </h3>
            <div className="results" style={{ gridTemplateColumns: `repeat(${pending.choices.length}, 1fr)` }}>
              {pending.choices.map((n) => (
                <button key={n} className="res" disabled={pending.disabled?.(n)} onClick={() => answer(n)}>
                  {n}
                </button>
              ))}
            </div>
            <div className="dialog-actions">
              <button className="btn ghost" onClick={() => setPending(null)}>
                Annulla
              </button>
            </div>
          </div>
        </div>
      )}

      {showStats && (
        <div className="dialog-backdrop" onClick={() => setShowStats(false)}>
          <div className="dialog wide" onClick={(e) => e.stopPropagation()}>
            <h3>Medie dell'incontro</h3>
            <StatsTable stats={gameStats(game)} nameOf={nameOf} compact />
            <div className="dialog-actions">
              <button className="btn primary" onClick={() => setShowStats(false)}>
                Chiudi
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

/** Lavagna della leg: punti e residuo di ogni visita (visibile su tablet) */
function VisitLog({ visits }: { visits: Visit[] }) {
  const cols = { A: [] as { score: string; left: number }[], B: [] as { score: string; left: number }[] };
  const left = { A: 501, B: 501 };
  for (const v of visits) {
    left[v.side] -= v.score;
    cols[v.side].push({ score: v.bust ? 'SB' : String(v.score), left: left[v.side] });
  }
  const rows = Math.max(cols.A.length, cols.B.length);
  return (
    <div className="sc-log">
      <table>
        <tbody>
          {Array.from({ length: rows }, (_, i) => rows - 1 - i).map((i) => (
            <tr key={i}>
              <td>{cols.A[i]?.score}</td>
              <td className="left">{cols.A[i]?.left}</td>
              <td className="darts">{(i + 1) * 3}</td>
              <td className="left">{cols.B[i]?.left}</td>
              <td>{cols.B[i]?.score}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Mantiene lo schermo acceso durante il segnapunti */
function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const req = () =>
      navigator.wakeLock
        ?.request('screen')
        .then((l) => (lock = l))
        .catch(() => {});
    req();
    const onVis = () => document.visibilityState === 'visible' && req();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      lock?.release().catch(() => {});
    };
  }, []);
}
