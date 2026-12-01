import { useState } from 'react';
import { savePlayer } from '../../db';
import { BLOCK_LABEL, MAX_BLOCKS_PER_PLAYER, MAX_PLAYERS, MIN_PLAYERS, validateSide } from '../../domain/rules';
import type { Block, Lineup, Match, Player, PlayerId, SideKey } from '../../domain/types';
import { usePlayerNames, usePlayers } from '../../hooks';
import type { UpdateMatch } from '../MatchPage';

type SlotRef =
  | { block: 'singoli'; i: number }
  | { block: 'doppi'; i: number; j: number }
  | { block: 'team'; i: number }
  | { block: 'riserve'; i: number };

function getSlot(l: Lineup, s: SlotRef): PlayerId | null {
  if (s.block === 'doppi') return l.doppi[s.i][s.j];
  return l[s.block][s.i];
}

function setSlot(l: Lineup, s: SlotRef, v: PlayerId | null) {
  if (s.block === 'doppi') l.doppi[s.i][s.j] = v;
  else l[s.block][s.i] = v;
}

/** Giocatori usati in un blocco, esclusa la posizione indicata */
function usedInBlock(l: Lineup, block: Block | 'riserve', exclude: SlotRef): Set<PlayerId> {
  const out = new Set<PlayerId>();
  const add = (p: PlayerId | null, s: SlotRef) => {
    if (p && JSON.stringify(s) !== JSON.stringify(exclude)) out.add(p);
  };
  if (block === 'doppi') l.doppi.forEach((pair, i) => pair.forEach((p, j) => add(p, { block: 'doppi', i, j })));
  else l[block].forEach((p, i) => add(p, { block, i } as SlotRef));
  return out;
}

function lineupBlocks(l: Lineup): Map<PlayerId, Set<Block>> {
  const m = new Map<PlayerId, Set<Block>>();
  const add = (p: PlayerId | null, b: Block) => {
    if (!p) return;
    if (!m.has(p)) m.set(p, new Set());
    m.get(p)!.add(b);
  };
  l.singoli.forEach((p) => add(p, 'singoli'));
  l.doppi.flat().forEach((p) => add(p, 'doppi'));
  l.team.forEach((p) => add(p, 'team'));
  return m;
}

export default function LineupTab({ match, update }: { match: Match; update: UpdateMatch }) {
  const [active, setActive] = useState<SideKey>('A');
  return (
    <>
      <div className="segmented only-narrow">
        {(['A', 'B'] as const).map((s) => (
          <button key={s} className={active === s ? 'active' : ''} onClick={() => setActive(s)}>
            {match[s].teamName || `Squadra ${s}`}
          </button>
        ))}
      </div>
      <div className="grid2">
        {(['A', 'B'] as const).map((s) => (
          <div key={s} className={active === s ? '' : 'hide-narrow'}>
            <SideLineup match={match} side={s} update={update} />
          </div>
        ))}
      </div>
      <a className="btn primary block spaced" href={`#/partita/${match.id}/risultati`}>
        Avanti: risultati ›
      </a>
    </>
  );
}

function SideLineup({ match, side, update }: { match: Match; side: SideKey; update: UpdateMatch }) {
  const s = match[side];
  const players = usePlayers(s.teamId) ?? [];
  const nameOf = usePlayerNames();
  const { issues, stats } = validateSide(match, side, nameOf);
  const blocks = lineupBlocks(s.lineup);

  if (!s.teamId) {
    return (
      <div className="card">
        <h3>Squadra {side}</h3>
        <p className="hint">
          Scegli prima la squadra nella scheda <a href={`#/partita/${match.id}/dati`}>Dati</a>.
        </p>
      </div>
    );
  }

  const change = (slot: SlotRef, v: PlayerId | null) =>
    update((m) => {
      setSlot(m[side].lineup, slot, v);
    });

  const select = (slot: SlotRef, label: string) => (
    <PlayerSelect
      key={JSON.stringify(slot)}
      label={label}
      slot={slot}
      lineup={s.lineup}
      players={players}
      blocks={blocks}
      teamId={s.teamId!}
      onChange={(v) => change(slot, v)}
    />
  );

  return (
    <div className="card lineup">
      <h3>
        {s.teamName}
        <span className={`count ${stats.playerCount >= MIN_PLAYERS && stats.playerCount <= MAX_PLAYERS ? 'ok' : ''}`}>
          {stats.playerCount} giocatori
        </span>
      </h3>

      <h4>Singoli · best of 7</h4>
      {[0, 1, 2].map((i) => select({ block: 'singoli', i }, `Singolo ${i + 1}`))}

      <h4>Doppi · best of 7</h4>
      {[0, 1, 2].map((i) => (
        <div key={i} className="pair">
          <span className="pair-label">Doppio {i + 1}</span>
          {select({ block: 'doppi', i, j: 0 }, '')}
          {select({ block: 'doppi', i, j: 1 }, '')}
        </div>
      ))}

      <h4>Team · best of 3</h4>
      {[0, 1, 2].map((i) => select({ block: 'team', i }, `${side}${i + 1}`))}

      <h4>Riserve</h4>
      {[0, 1].map((i) => select({ block: 'riserve', i }, `Riserva ${i + 1}`))}

      {issues.length > 0 ? (
        <ul className="issues">
          {issues.map((it, k) => (
            <li key={k} className={it.level}>
              {it.message}
            </li>
          ))}
        </ul>
      ) : (
        <p className="ok-msg">✓ Formazione valida</p>
      )}

      {stats.blocksByPlayer.size > 0 && (
        <details className="summary-players">
          <summary>Riepilogo blocchi per giocatore</summary>
          <ul>
            {[...stats.blocksByPlayer.entries()]
              .sort((a, b) => nameOf(a[0]).localeCompare(nameOf(b[0])))
              .map(([p, b]) => (
                <li key={p} className={b.size > MAX_BLOCKS_PER_PLAYER ? 'error' : ''}>
                  {nameOf(p)}: {[...b].map((x) => BLOCK_LABEL[x]).join(', ')}
                </li>
              ))}
          </ul>
        </details>
      )}
    </div>
  );
}

const NEW = '__new__';

function PlayerSelect({
  label,
  slot,
  lineup,
  players,
  blocks,
  teamId,
  onChange,
}: {
  label: string;
  slot: SlotRef;
  lineup: Lineup;
  players: Player[];
  blocks: Map<PlayerId, Set<Block>>;
  teamId: string;
  onChange: (v: PlayerId | null) => void;
}) {
  const value = getSlot(lineup, slot);
  const used = usedInBlock(lineup, slot.block, slot);
  const allTitolari = new Set(blocks.keys());
  const riserve = new Set(lineup.riserve.filter(Boolean));

  function why(p: Player): string | null {
    if (p.id === value) return null;
    if (used.has(p.id)) return 'già nel blocco';
    if (slot.block === 'riserve') return allTitolari.has(p.id) ? 'titolare' : null;
    if (riserve.has(p.id)) return 'riserva';
    const b = blocks.get(p.id);
    if (b && !b.has(slot.block) && b.size >= MAX_BLOCKS_PER_PLAYER) return `già in ${MAX_BLOCKS_PER_PLAYER} blocchi`;
    return null;
  }

  async function onSelect(v: string) {
    if (v === NEW) {
      const name = prompt('Nome del nuovo giocatore');
      if (name?.trim()) onChange(await savePlayer({ teamId, name }));
      return;
    }
    onChange(v || null);
  }

  const missing = value && !players.some((p) => p.id === value);

  return (
    <label className={`slot ${label ? '' : 'no-label'}`}>
      {label && <span>{label}</span>}
      <select value={value ?? ''} onChange={(e) => onSelect(e.target.value)} className={value ? '' : 'empty'}>
        <option value="">—</option>
        {missing && <option value={value!}>(giocatore rimosso)</option>}
        {players.map((p) => {
          const reason = why(p);
          const n = blocks.get(p.id)?.size ?? 0;
          return (
            <option key={p.id} value={p.id} disabled={!!reason}>
              {p.name}
              {reason ? ` (${reason})` : n > 0 && p.id !== value ? ` · ${n} blocc${n === 1 ? 'o' : 'hi'}` : ''}
            </option>
          );
        })}
        <option value={NEW}>+ Nuovo giocatore…</option>
      </select>
    </label>
  );
}
