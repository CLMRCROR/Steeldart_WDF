import type { AppUser, Match, MatchApproval, SideKey, Signature } from './types';
import { matchTotals } from './rules';

/** Stato di conferma del risultato */
export type ApprovalState =
  | 'in_corso' // partita non ancora conclusa
  | 'da_confermare' // conclusa, nessuna conferma
  | 'attesa_B' // confermata dal capitano A, manca B
  | 'attesa_A' // confermata dal capitano B, manca A
  | 'confermata' // confermata da entrambi, in attesa di convalida
  | 'convalidata' // ufficiale
  | 'contestata';

export const APPROVAL_LABEL: Record<ApprovalState, string> = {
  in_corso: 'In corso',
  da_confermare: 'Da confermare',
  attesa_A: 'Manca conferma A',
  attesa_B: 'Manca conferma B',
  confermata: 'Da convalidare',
  convalidata: 'Convalidata',
  contestata: 'Contestata',
};

export function approvalState(m: Match): ApprovalState {
  const a: MatchApproval = m.approval ?? {};
  if (a.validated) return 'convalidata';
  if (a.contested) return 'contestata';
  if (!matchTotals(m).complete) return 'in_corso';
  if (a.A && a.B) return 'confermata';
  if (a.A) return 'attesa_B';
  if (a.B) return 'attesa_A';
  return 'da_confermare';
}

/** Una partita confermata da almeno un capitano (o convalidata) non si modifica più */
export function isLocked(m: Match): boolean {
  const a = m.approval ?? {};
  return !!(a.A || a.B || a.validated);
}

/** Risultato ufficiale (conta nelle classifiche "solo convalidate") */
export function isOfficial(m: Match): boolean {
  return !!m.approval?.validated;
}

export function signature(user: AppUser | null, fallbackName = 'Utente locale'): Signature {
  return { userId: user?.id, name: user?.name ?? fallbackName, at: Date.now() };
}

// Operazioni (modificano la partita; i permessi si controllano con `can`)

export function confirmSide(m: Match, side: SideKey, sig: Signature) {
  m.approval = { ...m.approval, [side]: sig };
  // chi conferma ritira un'eventuale contestazione della propria parte
  if (m.approval.contested?.side === side) delete m.approval.contested;
}

export function withdrawConfirmation(m: Match, side: SideKey) {
  if (!m.approval || m.approval.validated) return;
  delete m.approval[side];
}

export function validate(m: Match, sig: Signature) {
  m.approval = { ...m.approval, validated: sig };
  delete m.approval.contested;
}

export function contest(m: Match, sig: Signature, note: string, side?: SideKey) {
  m.approval = { ...m.approval, contested: { ...sig, side, note } };
  // la contestazione annulla la conferma di chi contesta
  if (side) delete m.approval[side];
}

/** Riapre la partita: azzera conferme, convalida e contestazione */
export function reopen(m: Match) {
  m.approval = {};
}
