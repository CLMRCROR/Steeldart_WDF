import { useState } from 'react';
import { deleteUser, exportBackup, importBackup, LOCAL_ADMIN, PUBLIC_VIEWER, saveUser, setCurrentUser } from '../db';
import { Header, Page } from '../components/Layout';
import { useChampionships, useCurrentUser, usePlayers, useTeams, useUsers } from '../hooks';
import { canManageAll, canManageUsers } from '../domain/permissions';
import type { AppUser, Championship, Role, Team } from '../domain/types';

export const ROLE_LABEL: Record<Role, string> = { organizzatore: 'Organizzatore', capitano: 'Capitano' };

export default function ProfilePage() {
  const [msg, setMsg] = useState('');
  const me = useCurrentUser();
  const users = useUsers() ?? [];
  const teams = useTeams() ?? [];
  const championships = useChampionships() ?? [];
  const [editing, setEditing] = useState<Partial<AppUser> | null>(null);
  const teamName = (id?: string) => teams.find((t) => t.id === id)?.name ?? '';
  const champName = (id?: string) => championships.find((c) => c.id === id)?.name ?? '';

  async function doExport() {
    const data = await exportBackup();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const name = `steeldart-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const file = new File([blob], name, { type: 'application/json' });
    // su telefono/tablet prova prima la condivisione nativa (WhatsApp, Drive, mail…)
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: name });
        return;
      } catch {
        /* annullato: ripiega sul download */
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function doImport(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const n = await importBackup(JSON.parse(await f.text()));
      setMsg(`Importazione completata: ${n} record aggiornati.`);
    } catch (err) {
      setMsg(`Errore: ${(err as Error).message}`);
    }
  }

  if (me === undefined) return null;
  const visibleUsers = users.filter((u) => canManageUsers(me, u.championshipId) || u.id === me?.id);

  return (
    <>
      <Header title="Profilo" />
      <Page nav>
        <section className="card">
          <h3>Chi sta usando l'app</h3>
          <select
            value={me === null ? PUBLIC_VIEWER : me.id === LOCAL_ADMIN.id ? '' : me.id}
            onChange={(e) => setCurrentUser(e.target.value || undefined)}
          >
            <option value="">{LOCAL_ADMIN.name} (tutti i permessi)</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} · {ROLE_LABEL[u.role]}
                {u.teamId ? ` ${teamName(u.teamId)}` : u.championshipId ? ` ${champName(u.championshipId)}` : ''}
              </option>
            ))}
            <option value={PUBLIC_VIEWER}>Pubblico (sola lettura)</option>
          </select>
          <p className="hint small">
            Per ora la scelta serve a provare i ruoli su questo dispositivo. Con il server l'accesso avverrà con un
            codice inviato via email all'indirizzo dell'utente.
          </p>
        </section>

        <h2>
          Utenti <small className="muted">· organizzatori e capitani</small>
        </h2>
        {canManageUsers(me) && (
          <button
            className="btn block"
            onClick={() => setEditing({ role: 'capitano', championshipId: me?.championshipId, name: '', email: '' })}
          >
            + Nuovo utente
          </button>
        )}
        {visibleUsers.length === 0 && <p className="empty">Nessun utente.</p>}
        <ul className="list">
          {visibleUsers.map((u) => (
            <li key={u.id} className="player-row">
              <span>
                <b>{u.name}</b> <span className={`badge role-${u.role}`}>{ROLE_LABEL[u.role]}</span>
                <small className="muted sub">
                  {u.email}
                  {u.teamId && ` · ${teamName(u.teamId)}`}
                  {u.role === 'organizzatore' &&
                    ` · ${u.championshipId ? champName(u.championshipId) : 'tutti i campionati'}`}
                </small>
              </span>
              {canManageUsers(me, u.championshipId) && (
                <button className="btn ghost small" onClick={() => setEditing(u)}>
                  Modifica
                </button>
              )}
            </li>
          ))}
        </ul>

        <h2>Backup</h2>
        <p className="hint">
          I dati sono salvati solo su questo dispositivo. Esporta un backup per non perderli o per trasferirli su un
          altro telefono/tablet. L'importazione unisce i dati mantenendo la versione più recente di ogni record.
        </p>
        <button className="btn primary block" onClick={doExport}>
          Esporta backup
        </button>
        {canManageAll(me) && (
          <label className="btn block spaced">
            Importa backup…
            <input type="file" accept="application/json,.json" onChange={doImport} hidden />
          </label>
        )}
        {msg && <p className="banner">{msg}</p>}
      </Page>

      {editing && (
        <UserDialog
          user={editing}
          me={me}
          onClose={() => setEditing(null)}
          championships={championships}
          teams={teams}
        />
      )}
    </>
  );
}

function UserDialog({
  user,
  me,
  onClose,
  championships,
  teams,
}: {
  user: Partial<AppUser>;
  me: AppUser | null;
  onClose: () => void;
  championships: Championship[];
  teams: Team[];
}) {
  const [u, setU] = useState<Partial<AppUser>>(user);
  const [err, setErr] = useState('');
  const players = usePlayers(u.teamId) ?? [];
  const set = (patch: Partial<AppUser>) => setU({ ...u, ...patch });
  // un organizzatore limitato a un campionato gestisce solo quello
  const champs = championships.filter((c) => !me?.championshipId || c.id === me.championshipId);
  const teamOptions = teams.filter((t) => t.championshipId && champs.some((c) => c.id === t.championshipId));

  async function save() {
    setErr('');
    if (!u.name?.trim()) return setErr('Inserisci il nome');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(u.email ?? '')) return setErr('Email non valida');
    if (u.role === 'capitano' && !u.teamId) return setErr('Scegli la squadra del capitano');
    if (u.role === 'organizzatore' && me?.championshipId && u.championshipId !== me.championshipId)
      return setErr('Puoi creare solo organizzatori del tuo campionato');
    const team = teams.find((t) => t.id === u.teamId);
    try {
      await saveUser({
        ...(u as AppUser),
        championshipId: u.role === 'capitano' ? team?.championshipId : u.championshipId,
      });
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <h3>{u.id ? 'Modifica utente' : 'Nuovo utente'}</h3>
        <label className="field">
          <span>Nome e cognome</span>
          <input value={u.name ?? ''} onChange={(e) => set({ name: e.target.value })} autoFocus />
        </label>
        <label className="field">
          <span>Email (per l'accesso)</span>
          <input
            type="email"
            inputMode="email"
            autoCapitalize="off"
            value={u.email ?? ''}
            onChange={(e) => set({ email: e.target.value })}
          />
        </label>
        <label className="field">
          <span>Ruolo</span>
          <select value={u.role} onChange={(e) => set({ role: e.target.value as Role })}>
            <option value="capitano">Capitano</option>
            <option value="organizzatore">Organizzatore</option>
          </select>
        </label>
        {u.role === 'capitano' ? (
          <>
            <label className="field">
              <span>Squadra</span>
              <select value={u.teamId ?? ''} onChange={(e) => set({ teamId: e.target.value, playerId: undefined })}>
                <option value="">— scegli —</option>
                {teamOptions.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            {u.teamId && (
              <label className="field">
                <span>È anche un giocatore della rosa? (facoltativo)</span>
                <select
                  value={u.playerId ?? ''}
                  onChange={(e) => {
                    const p = players.find((x) => x.id === e.target.value);
                    set({ playerId: e.target.value || undefined, name: u.name || p?.name });
                  }}
                >
                  <option value="">— no —</option>
                  {players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </>
        ) : (
          <label className="field">
            <span>Campionato gestito</span>
            <select
              value={u.championshipId ?? ''}
              onChange={(e) => set({ championshipId: e.target.value || undefined })}
            >
              {!me?.championshipId && <option value="">Tutti i campionati</option>}
              {champs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {c.season}
                </option>
              ))}
            </select>
          </label>
        )}
        {err && <p className="issues">{err}</p>}
        <div className="dialog-actions">
          {u.id && (
            <button
              className="btn ghost danger"
              onClick={async () => {
                if (confirm(`Eliminare l'utente ${u.name}?`)) {
                  await deleteUser(u.id!);
                  onClose();
                }
              }}
            >
              Elimina
            </button>
          )}
          <span style={{ flex: 1 }} />
          <button className="btn ghost" onClick={onClose}>
            Annulla
          </button>
          <button className="btn primary" onClick={save}>
            Salva
          </button>
        </div>
      </div>
    </div>
  );
}
