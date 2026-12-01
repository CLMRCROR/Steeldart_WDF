import { useState } from 'react';
import {
  BLOCKS,
  BLOCK_LABEL,
  gamePlayers,
  gameSlot,
  gameWinner,
  lineupPlayers,
  matchTotals,
  possibleResults,
  slotLabel,
  validateSide,
} from '../../domain/rules';
import type { Game, Match, PlayerId, SideKey } from '../../domain/types';
import { usePlayerNames } from '../../hooks';
import { fmtAvg, sideAverage } from '../../domain/stats';
import type { UpdateMatch } from '../MatchPage';

export function gameTitle(g: Game): string {
  if (g.block === 'singoli') return `Singolo ${g.index + 1}`;
  if (g.block === 'doppi') return `Doppio ${g.index + 1}`;
  return `${slotLabel('A', gameSlot(g, 'A'))} – ${slotLabel('B', gameSlot(g, 'B'))}`;
}

export default function ResultsTab({
  match,
  update,
  canEdit = true,
}: {
  match: Match;
  update: UpdateMatch;
  canEdit?: boolean;
}) {
  const nameOf = usePlayerNames();
  const [open, setOpen] = useState<string | null>(null);
  const [sub, setSub] = useState<{ gameId: string; side: SideKey } | null>(null);
  const totals = matchTotals(match);
  const errors = (['A', 'B'] as const).flatMap((s) =>
    validateSide(match, s, nameOf).issues.map((i) => `${match[s].teamName || s}: ${i.message}`),
  );

  function setResult(game: Game, a: number | null, b: number | null) {
    const scored = game.legs?.some((l) => l.visits.length);
    if (scored) {
      const msg =
        a == null
          ? 'Cancellare il risultato e tutte le legs registrate con il segnapunti?'
          : 'Il risultato è stato registrato con il segnapunti. Sostituirlo con quello manuale? (le medie restano)';
      if (!confirm(msg)) return;
    }
    update((m) => {
      const g = m.games.find((x) => x.id === game.id)!;
      g.legsA = a;
      g.legsB = b;
      if (a == null) delete g.legs;
    });
    // apre automaticamente la prossima partita senza risultato
    const idx = match.games.findIndex((g) => g.id === game.id);
    const next = a == null ? null : match.games.slice(idx + 1).find((g) => g.legsA == null);
    setOpen(next?.id ?? null);
  }

  return (
    <>
      {errors.length > 0 && (
        <div className="banner warn">
          <strong>Formazioni incomplete o non valide</strong>
          <ul>
            {errors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      {BLOCKS.map((block) => {
        const s = totals[block];
        return (
          <section key={block} className="block">
            <h2>
              {BLOCK_LABEL[block]} <small>best of {block === 'team' ? 3 : 7}</small>
              <span className="block-score">
                {block === 'team' ? (
                  <>
                    vinte {s.A}–{s.B}
                    {totals.teamPoints && (
                      <b>
                        {' '}
                        · punti {totals.teamPoints.A}–{totals.teamPoints.B}
                      </b>
                    )}
                  </>
                ) : (
                  <b>
                    {s.A}–{s.B}
                  </b>
                )}
              </span>
            </h2>
            {match.games
              .filter((g) => g.block === block)
              .map((g) => (
                <GameCard
                  key={g.id}
                  match={match}
                  game={g}
                  nameOf={nameOf}
                  open={open === g.id}
                  onToggle={() => setOpen(open === g.id ? null : g.id)}
                  onResult={(a, b) => setResult(g, a, b)}
                  onSub={(side) => setSub({ gameId: g.id, side })}
                />
              ))}
          </section>
        );
      })}

      {totals.complete && (
        <div className="banner success">
          Partita conclusa: <b>{match[totals.winner!].teamName || `Squadra ${totals.winner}`}</b> vince{' '}
          {totals.points.A}–{totals.points.B} (legs {totals.legs.A}–{totals.legs.B}).{' '}
          <a href={`#/partita/${match.id}/foglio`}>
            {canEdit ? 'Vai al foglio per la conferma dei capitani ›' : 'Vedi il foglio partita'}
          </a>
        </div>
      )}

      {sub && (
        <SubstitutionDialog
          match={match}
          game={match.games.find((g) => g.id === sub.gameId)!}
          side={sub.side}
          nameOf={nameOf}
          onClose={() => setSub(null)}
          update={update}
        />
      )}
    </>
  );
}

function GameCard({
  match,
  game,
  nameOf,
  open,
  onToggle,
  onResult,
  onSub,
}: {
  match: Match;
  game: Game;
  nameOf: (id: string | null) => string;
  open: boolean;
  onToggle: () => void;
  onResult: (a: number | null, b: number | null) => void;
  onSub: (side: SideKey) => void;
}) {
  const winner = gameWinner(game);
  const names = (side: SideKey) => {
    const ps = gamePlayers(match, game, side);
    const subbed = side === 'A' ? game.overrideA : game.overrideB;
    return <span className={subbed?.length ? 'subbed' : ''}>{ps.map((p) => nameOf(p) || '—').join(' / ')}</span>;
  };
  const hasReserves = (side: SideKey) => match[side].lineup.riserve.some(Boolean);
  const scored = game.legs?.some((l) => l.visits.length);
  const live = scored && !winner;

  return (
    <div className={`game ${open ? 'open' : ''} ${winner ? 'done' : ''}`}>
      <button className="game-head" onClick={onToggle}>
        <span className="game-title">
          {gameTitle(game)}
          {live && <span className="live">● in corso</span>}
          {scored && (
            <span className="avgs">
              media {fmtAvg(sideAverage(game, 'A'))} – {fmtAvg(sideAverage(game, 'B'))}
            </span>
          )}
        </span>
        <span className={`side a ${winner === 'A' ? 'win' : ''}`}>{names('A')}</span>
        <span className="legs">
          {game.legsA ?? '·'} – {game.legsB ?? '·'}
        </span>
        <span className={`side b ${winner === 'B' ? 'win' : ''}`}>{names('B')}</span>
      </button>
      {open && (
        <div className="game-body">
          <a className="btn primary block scorer-btn" href={`#/partita/${match.id}/segnapunti/${game.id}`}>
            🎯 {scored ? 'Apri segnapunti' : 'Segnapunti 501'}
          </a>
          <div className="or">oppure inserisci il risultato</div>
          <div className="results">
            {possibleResults(game.bestOf).map(([a, b]) => (
              <button
                key={`${a}-${b}`}
                className={`res ${a > b ? 'res-a' : 'res-b'} ${game.legsA === a && game.legsB === b ? 'selected' : ''}`}
                onClick={() => onResult(a, b)}
              >
                {a}–{b}
              </button>
            ))}
          </div>
          <div className="game-tools">
            {hasReserves('A') && (
              <button className="btn ghost small" onClick={() => onSub('A')}>
                Sostituzione {match.A.teamName || 'A'}
              </button>
            )}
            {winner && (
              <button className="btn ghost small danger" onClick={() => onResult(null, null)}>
                Cancella risultato
              </button>
            )}
            {hasReserves('B') && (
              <button className="btn ghost small" onClick={() => onSub('B')}>
                Sostituzione {match.B.teamName || 'B'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function SubstitutionDialog({
  match,
  game,
  side,
  nameOf,
  onClose,
  update,
}: {
  match: Match;
  game: Game;
  side: SideKey;
  nameOf: (id: string | null) => string;
  onClose: () => void;
  update: UpdateMatch;
}) {
  const original = lineupPlayers(match[side].lineup, game, side);
  const [players, setPlayers] = useState<(PlayerId | null)[]>(gamePlayers(match, game, side));
  const [following, setFollowing] = useState(true);
  const reserves = match[side].lineup.riserve.filter((r): r is PlayerId => !!r);
  const slot = gameSlot(game, side);

  const targets = (m: Match) =>
    m.games.filter(
      (g) =>
        g.id === game.id ||
        (following &&
          game.block === 'team' &&
          g.block === 'team' &&
          g.index > game.index &&
          gameSlot(g, side) === slot &&
          g.legsA == null),
    );

  function apply(m: Match, value: (PlayerId | null)[]) {
    const same = value.every((p, i) => p === original[i]);
    for (const g of targets(m)) {
      if (side === 'A') g.overrideA = same ? undefined : (value as PlayerId[]);
      else g.overrideB = same ? undefined : (value as PlayerId[]);
    }
  }

  const preview = structuredClone(match);
  apply(preview, players);
  // mostra solo i problemi introdotti da questa sostituzione
  const before = new Set(validateSide(match, side, nameOf).issues.map((i) => i.message));
  const issues = validateSide(preview, side, nameOf).issues.filter((i) => !before.has(i.message));

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <h3>
          Sostituzione · {gameTitle(game)} · {match[side].teamName}
        </h3>
        {players.map((p, i) => (
          <label key={i} className="field">
            <span>
              {game.block === 'team' ? slotLabel(side, slot) : `Giocatore ${i + 1}`} (in formazione:{' '}
              {nameOf(original[i])})
            </span>
            <select value={p ?? ''} onChange={(e) => setPlayers(players.map((x, k) => (k === i ? e.target.value : x)))}>
              {original[i] && <option value={original[i]!}>{nameOf(original[i])}</option>}
              {reserves.map((r) => (
                <option key={r} value={r}>
                  {nameOf(r)} (riserva)
                </option>
              ))}
            </select>
          </label>
        ))}
        {game.block === 'team' && (
          <label className="check">
            <input type="checkbox" checked={following} onChange={(e) => setFollowing(e.target.checked)} />
            Applica anche alle successive partite di {slotLabel(side, slot)} ancora da giocare
          </label>
        )}
        {issues.length > 0 && (
          <ul className="issues">
            {issues.map((it, k) => (
              <li key={k} className={it.level}>
                {it.message}
              </li>
            ))}
          </ul>
        )}
        <div className="dialog-actions">
          <button className="btn ghost" onClick={onClose}>
            Annulla
          </button>
          <button
            className="btn primary"
            disabled={issues.some((i) => i.level === 'error')}
            onClick={() => {
              update((m) => apply(m, players));
              onClose();
            }}
          >
            Conferma
          </button>
        </div>
      </div>
    </div>
  );
}
