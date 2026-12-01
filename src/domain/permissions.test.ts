import { describe, expect, it } from 'vitest';
import {
  approvalState,
  confirmSide,
  contest,
  isLocked,
  reopen,
  signature,
  validate,
  withdrawConfirmation,
} from './approval';
import {
  canConfirm,
  canContest,
  canCreateMatch,
  canEditMatch,
  canEditRoster,
  canManageTeam,
  canReopen,
  canValidate,
  canWithdraw,
} from './permissions';
import { createGames, emptySide } from './rules';
import type { AppUser, Match, Team } from './types';

const org: AppUser = {
  id: 'o',
  name: 'Org',
  email: 'o@x.it',
  role: 'organizzatore',
  championshipId: 'c1',
  updatedAt: 0,
};
const orgAltro: AppUser = { ...org, id: 'o2', championshipId: 'c2' };
const capA: AppUser = {
  id: 'ca',
  name: 'Cap A',
  email: 'a@x.it',
  role: 'capitano',
  championshipId: 'c1',
  teamId: 'tA',
  updatedAt: 0,
};
const capB: AppUser = { ...capA, id: 'cb', email: 'b@x.it', teamId: 'tB' };
const capC: AppUser = { ...capA, id: 'cc', email: 'c@x.it', teamId: 'tC' };

function match(complete = true): Match {
  const A = emptySide();
  const B = emptySide();
  A.teamId = 'tA';
  B.teamId = 'tB';
  const games = createGames();
  if (complete) for (const g of games) [g.legsA, g.legsB] = g.bestOf === 7 ? [4, 1] : [2, 0];
  return {
    id: 'm',
    championshipId: 'c1',
    createdAt: 0,
    updatedAt: 0,
    faseRegionale: '',
    girone: '',
    data: '',
    giornata: '',
    A,
    B,
    games,
    status: 'conclusa',
  };
}

describe('permessi', () => {
  const team: Team = { id: 'tA', name: 'A', championshipId: 'c1', updatedAt: 0 };

  it('squadre e rose', () => {
    expect(canManageTeam(org, team)).toBe(true);
    expect(canManageTeam(orgAltro, team)).toBe(false);
    expect(canManageTeam(capA, team)).toBe(false);
    expect(canEditRoster(capA, team)).toBe(true);
    expect(canEditRoster(capB, team)).toBe(false);
    expect(canEditRoster(null, team)).toBe(false);
  });

  it('creazione e modifica partite', () => {
    expect(canCreateMatch(capA, 'c1')).toBe(true);
    expect(canCreateMatch(capA, 'c2')).toBe(false);
    expect(canCreateMatch(null, 'c1')).toBe(false);
    const m = match(false);
    expect(canEditMatch(capA, m)).toBe(true);
    expect(canEditMatch(capB, m)).toBe(true);
    expect(canEditMatch(capC, m)).toBe(false);
    expect(canEditMatch(org, m)).toBe(true);
    expect(canEditMatch(orgAltro, m)).toBe(false);
    expect(canEditMatch(null, m)).toBe(false);
  });
});

describe('conferme del risultato', () => {
  it('flusso completo: conferma A, conferma B, convalida', () => {
    const m = match();
    expect(approvalState(m)).toBe('da_confermare');
    expect(canConfirm(capA, m, 'A')).toBe(true);
    expect(canConfirm(capA, m, 'B')).toBe(false);
    expect(canValidate(capA, m)).toBe(false);

    confirmSide(m, 'A', signature(capA));
    expect(approvalState(m)).toBe('attesa_B');
    expect(isLocked(m)).toBe(true);
    expect(canEditMatch(capA, m)).toBe(false);
    expect(canEditMatch(org, m)).toBe(false);

    confirmSide(m, 'B', signature(capB));
    expect(approvalState(m)).toBe('confermata');
    expect(canValidate(org, m)).toBe(true);
    validate(m, signature(org));
    expect(approvalState(m)).toBe('convalidata');
    expect(canWithdraw(capA, m, 'A')).toBe(false);
    expect(canContest(capB, m)).toBe(false);
    expect(canReopen(org, m)).toBe(true);
    reopen(m);
    expect(approvalState(m)).toBe('da_confermare');
    expect(isLocked(m)).toBe(false);
  });

  it('non si conferma una partita in corso', () => {
    const m = match(false);
    expect(approvalState(m)).toBe('in_corso');
    expect(canConfirm(capA, m, 'A')).toBe(false);
    expect(canValidate(org, m)).toBe(false);
  });

  it('ritiro della conferma e contestazione', () => {
    const m = match();
    confirmSide(m, 'A', signature(capA));
    expect(canWithdraw(capA, m, 'A')).toBe(true);
    expect(canWithdraw(capB, m, 'A')).toBe(false);
    withdrawConfirmation(m, 'A');
    expect(isLocked(m)).toBe(false);

    confirmSide(m, 'A', signature(capA));
    expect(canContest(capB, m)).toBe(true);
    expect(canContest(capC, m)).toBe(false);
    contest(m, signature(capB), 'Il doppio 2 è finito 4-3 per noi', 'B');
    expect(approvalState(m)).toBe('contestata');
    expect(m.approval?.contested?.note).toContain('doppio 2');
    expect(canValidate(org, m)).toBe(true);
    reopen(m);
    expect(approvalState(m)).toBe('da_confermare');
  });
});
