import { useState } from 'react';
import { BLOCK_LABEL, BLOCKS } from '../domain/rules';
import { PLAYER_SORT_LABEL, playerStandings, teamStandings, type PlayerSort } from '../domain/standings';
import type { Block } from '../domain/types';
import { useAllPlayers, useChampionships, useMatches, usePlayerNames, useTeams } from '../hooks';
import { Empty, Header, Page } from '../components/Layout';
import ChampionshipSelect, { rememberedChampionship } from '../components/ChampionshipSelect';
import StatsTable from '../components/StatsTable';

type View = 'squadre' | 'giocatori';

export default function RankingsPage() {
  const championships = useChampionships();
  const teams = useTeams() ?? [];
  const matches = useMatches() ?? [];
  const players = useAllPlayers() ?? [];
  const nameOf = usePlayerNames();
  const [champId, setChampId] = useState(rememberedChampionship);
  const [girone, setGirone] = useState('');
  const [view, setView] = useState<View>('squadre');
  const [sort, setSort] = useState<PlayerSort>('vittorie');
  const [block, setBlock] = useState<Block | 'individuali' | ''>('');
  const [minGames, setMinGames] = useState(0);

  const champ = championships?.find((c) => c.id === champId);
  const gironi = champ
    ? [
        ...new Set([
          ...champ.gironi,
          ...teams.filter((t) => t.championshipId === champ.id && t.girone).map((t) => t.girone!),
        ]),
      ]
    : [];
  const g = gironi.includes(girone) ? girone : '';

  const teamById = new Map(teams.map((t) => [t.id, t]));
  const playerTeam = new Map(players.map((p) => [p.id, p.teamId]));

  return (
    <>
      <Header title="Classifiche" />
      <Page nav>
        {championships && championships.length === 0 ? (
          <Empty>
            Nessun campionato. <a href="#/campionati">Crea un campionato</a>.
          </Empty>
        ) : (
          <>
            <div className="grid2 filters">
              <ChampionshipSelect value={champId} onChange={setChampId} />
              {gironi.length > 0 && (
                <select value={g} onChange={(e) => setGirone(e.target.value)}>
                  <option value="">Tutti i gironi</option>
                  {gironi.map((x) => (
                    <option key={x} value={x}>
                      Girone {x}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div className="segmented">
              {(['squadre', 'giocatori'] as const).map((v) => (
                <button key={v} className={view === v ? 'active' : ''} onClick={() => setView(v)}>
                  {v === 'squadre' ? 'Squadre' : 'Giocatori'}
                </button>
              ))}
            </div>

            {champ && view === 'squadre' && (
              <TeamTable rows={teamStandings(champ, teams, matches, g || undefined)} mode={champ.standings.mode} />
            )}

            {champ && view === 'giocatori' && (
              <>
                <div className="grid3 filters">
                  <label className="field">
                    <span>Ordina per</span>
                    <select value={sort} onChange={(e) => setSort(e.target.value as PlayerSort)}>
                      {Object.entries(PLAYER_SORT_LABEL).map(([k, l]) => (
                        <option key={k} value={k}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span>Incontri</span>
                    <select value={block} onChange={(e) => setBlock(e.target.value as Block | 'individuali' | '')}>
                      <option value="">Tutti</option>
                      <option value="individuali">Individuali (singoli + team)</option>
                      {BLOCKS.map((b) => (
                        <option key={b} value={b}>
                          {BLOCK_LABEL[b]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span>Minimo incontri</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={minGames}
                      onChange={(e) => setMinGames(Math.max(0, Number(e.target.value) || 0))}
                    />
                  </label>
                </div>
                <StatsTable
                  rank
                  rows={playerStandings(champ, teams, matches, {
                    girone: g || undefined,
                    sort,
                    block: block || undefined,
                    minGames,
                    teamOf: (p) => playerTeam.get(p),
                  })}
                  nameOf={nameOf}
                  teamOf={(p) => teamById.get(playerTeam.get(p) ?? '')?.name ?? ''}
                />
                <p className="hint small">
                  Incontri e legs contano tutti i risultati del foglio; media, first 9 e % di chiusura solo gli incontri
                  giocati con il segnapunti.
                </p>
              </>
            )}
          </>
        )}
      </Page>
    </>
  );
}

function TeamTable({ rows, mode }: { rows: ReturnType<typeof teamStandings>; mode: 'vittorie' | 'punti_partita' }) {
  if (rows.length === 0) return <Empty>Nessuna squadra iscritta.</Empty>;
  return (
    <>
      <div className="table-wrap">
        <table className="stats standings">
          <thead>
            <tr>
              <th>#</th>
              <th className="name-h">Squadra</th>
              <th title="Punti in classifica">Pt</th>
              <th title="Partite giocate">G</th>
              <th title="Vinte">V</th>
              <th title="Perse">P</th>
              <th title="Punti partita fatti – subiti">Punti partita</th>
              <th title="Differenza punti partita">±</th>
              <th title="Legs vinte – perse">Legs</th>
              <th title="Differenza legs">±</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.teamId}>
                <td className="rank">{i + 1}</td>
                <td className="name">
                  <a href={`#/squadre/${r.teamId}`}>{r.name}</a>
                  {r.girone && <small className="muted"> {r.girone}</small>}
                </td>
                <td className="strong">{r.points}</td>
                <td>{r.played}</td>
                <td>{r.won}</td>
                <td>{r.lost}</td>
                <td>
                  {r.matchPointsFor}–{r.matchPointsAgainst}
                </td>
                <td>{signed(r.matchPointsFor - r.matchPointsAgainst)}</td>
                <td>
                  {r.legsFor}–{r.legsAgainst}
                </td>
                <td>{signed(r.legsFor - r.legsAgainst)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="hint small">
        {mode === 'vittorie' ? 'Punti per vittoria/sconfitta' : 'Punti = somma dei punti del foglio partita'} (si cambia
        nella scheda del campionato). Contano solo le partite concluse.
      </p>
    </>
  );
}

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));
