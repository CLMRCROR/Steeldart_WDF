import { useLiveQuery } from 'dexie-react-hooks';
import { db, LOCAL_ADMIN, PUBLIC_VIEWER } from './db';
import type { AppUser, Championship, Player, Team } from './domain/types';

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'it');

export function useUsers(): AppUser[] | undefined {
  return useLiveQuery(async () => (await db.users.toArray()).filter((u) => !u.deleted).sort(byName));
}

/**
 * Utente che sta usando il dispositivo (null = pubblico, sola lettura).
 * `undefined` mentre carica.
 */
export function useCurrentUser(): AppUser | null | undefined {
  return useLiveQuery(async () => {
    const s = await db.settings.get('currentUserId');
    const id = s?.value as string | undefined;
    if (!id) return LOCAL_ADMIN;
    if (id === PUBLIC_VIEWER) return null;
    const u = await db.users.get(id);
    return u && !u.deleted ? u : LOCAL_ADMIN;
  });
}

export function useChampionships(): Championship[] | undefined {
  return useLiveQuery(async () =>
    (await db.championships.toArray())
      .filter((c) => !c.deleted)
      .sort((a, b) => b.season.localeCompare(a.season) || a.name.localeCompare(b.name, 'it')),
  );
}

export function useChampionship(id: string | undefined) {
  return useLiveQuery(() => (id ? db.championships.get(id) : undefined), [id]);
}

export function useTeams(): Team[] | undefined {
  return useLiveQuery(async () => (await db.teams.toArray()).filter((t) => !t.deleted).sort(byName));
}

export function useTeam(id: string | undefined) {
  return useLiveQuery(() => (id ? db.teams.get(id) : undefined), [id]);
}

export function usePlayers(teamId: string | null | undefined): Player[] | undefined {
  return useLiveQuery(
    async () =>
      teamId ? (await db.players.where('teamId').equals(teamId).toArray()).filter((p) => !p.deleted).sort(byName) : [],
    [teamId],
  );
}

export function useAllPlayers(): Player[] | undefined {
  return useLiveQuery(async () => (await db.players.toArray()).filter((p) => !p.deleted));
}

/** Tutti i giocatori (anche eliminati) per risolvere i nomi nei fogli partita storici */
export function usePlayerNames(): (id: string | null | undefined) => string {
  const players = useLiveQuery(() => db.players.toArray()) ?? [];
  const map = new Map(players.map((p) => [p.id, p.name]));
  return (id) => (id ? (map.get(id) ?? '?') : '');
}

export function useMatches() {
  return useLiveQuery(async () =>
    (await db.matches.toArray())
      .filter((m) => !m.deleted)
      .sort((a, b) => b.data.localeCompare(a.data) || b.createdAt - a.createdAt),
  );
}

export function useMatch(id: string | undefined) {
  return useLiveQuery(() => (id ? db.matches.get(id) : undefined), [id]);
}
