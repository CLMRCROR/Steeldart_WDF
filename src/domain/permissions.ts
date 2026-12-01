import type { AppUser, Championship, Match, SideKey, Team } from './types';
import { approvalState, isLocked } from './approval';

/**
 * Permessi dell'app. Questo file verrà usato identico anche dal server (Cloudflare Worker),
 * che ricontrollerà ogni modifica ricevuta dai dispositivi.
 *
 * - organizzatore: gestisce i campionati (tutti, o solo quello assegnato), squadre, utenti,
 *   partite; convalida e riapre i risultati.
 * - capitano: gestisce la rosa della propria squadra; crea e compila le partite della propria
 *   squadra; conferma o contesta il risultato per la propria parte.
 * - nessun utente (pubblico): sola lettura.
 */

export type Viewer = AppUser | null;

const isOrganizer = (u: Viewer, championshipId?: string): boolean =>
  !!u && u.role === 'organizzatore' && (!u.championshipId || !championshipId || u.championshipId === championshipId);

const isCaptainOf = (u: Viewer, teamId?: string | null): boolean =>
  !!u && u.role === 'capitano' && !!teamId && u.teamId === teamId;

/** Parte della partita (A/B) di cui l'utente è capitano */
export function captainSide(u: Viewer, m: Match): SideKey | null {
  if (isCaptainOf(u, m.A.teamId)) return 'A';
  if (isCaptainOf(u, m.B.teamId)) return 'B';
  return null;
}

export function canManageChampionship(u: Viewer, c?: Championship | null): boolean {
  return isOrganizer(u, c?.id);
}

/** Creare campionati e gestire gli utenti: solo organizzatori senza limiti di campionato */
export function canManageAll(u: Viewer): boolean {
  return !!u && u.role === 'organizzatore' && !u.championshipId;
}

export function canManageUsers(u: Viewer, championshipId?: string): boolean {
  return isOrganizer(u, championshipId);
}

/** Creare/rinominare/eliminare squadre e assegnarle al campionato */
export function canManageTeam(u: Viewer, t?: Team | null, championshipId?: string): boolean {
  return isOrganizer(u, t?.championshipId ?? championshipId);
}

/** Gestire la rosa (giocatori) di una squadra */
export function canEditRoster(u: Viewer, t?: Team | null): boolean {
  return canManageTeam(u, t) || isCaptainOf(u, t?.id);
}

export function canCreateMatch(u: Viewer, championshipId?: string): boolean {
  if (!championshipId) return false;
  return isOrganizer(u, championshipId) || (!!u && u.role === 'capitano' && u.championshipId === championshipId);
}

/** Modificare dati, formazioni e risultati (solo se non già confermata) */
export function canEditMatch(u: Viewer, m: Match): boolean {
  if (isLocked(m)) return false;
  if (isOrganizer(u, m.championshipId)) return true;
  if (!u || u.role !== 'capitano') return false;
  // partita appena creata dal capitano, squadre non ancora scelte
  if (!m.A.teamId && !m.B.teamId) return m.createdBy === u.id;
  return captainSide(u, m) !== null;
}

export function canDeleteMatch(u: Viewer, m: Match): boolean {
  return isOrganizer(u, m.championshipId) || (!isLocked(m) && m.createdBy === u?.id && !!u);
}

/** Confermare il risultato per una parte */
export function canConfirm(u: Viewer, m: Match, side: SideKey): boolean {
  const s = approvalState(m);
  if (s === 'in_corso' || s === 'convalidata' || m.approval?.[side]) return false;
  return captainSide(u, m) === side || isOrganizer(u, m.championshipId);
}

export function canWithdraw(u: Viewer, m: Match, side: SideKey): boolean {
  if (!m.approval?.[side] || m.approval.validated) return false;
  return m.approval[side]!.userId === u?.id || captainSide(u, m) === side || isOrganizer(u, m.championshipId);
}

export function canContest(u: Viewer, m: Match): boolean {
  const s = approvalState(m);
  if (s === 'in_corso' || s === 'convalidata' || s === 'contestata') return false;
  return captainSide(u, m) !== null;
}

export function canValidate(u: Viewer, m: Match): boolean {
  const s = approvalState(m);
  return s !== 'in_corso' && s !== 'convalidata' && isOrganizer(u, m.championshipId);
}

export function canReopen(u: Viewer, m: Match): boolean {
  return isOrganizer(u, m.championshipId) && (isLocked(m) || !!m.approval?.contested);
}
