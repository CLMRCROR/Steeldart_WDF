import {
  APPROVAL_LABEL,
  approvalState,
  confirmSide,
  contest,
  reopen,
  signature,
  validate,
  withdrawConfirmation,
} from '../../domain/approval';
import {
  canConfirm,
  canContest,
  canReopen,
  canValidate,
  canWithdraw,
  captainSide,
  type Viewer,
} from '../../domain/permissions';
import { matchTotals } from '../../domain/rules';
import type { Match, Signature } from '../../domain/types';
import type { UpdateMatch } from '../MatchPage';

export const fmtWhen = (at: number) =>
  new Date(at).toLocaleString('it-IT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

/** Conferme dei capitani e convalida dell'organizzatore (sostituiscono le firme del foglio) */
export default function ApprovalPanel({ match, me, update }: { match: Match; me: Viewer; update: UpdateMatch }) {
  const state = approvalState(match);
  const t = matchTotals(match);
  const a = match.approval ?? {};
  const result = `${match.A.teamName} ${t.points.A}–${t.points.B} ${match.B.teamName} (legs ${t.legs.A}–${t.legs.B})`;
  const mySide = captainSide(me, match);

  const sigLine = (s: Signature) => (
    <span className="sig">
      ✓ {s.name} <small className="muted">· {fmtWhen(s.at)}</small>
    </span>
  );

  return (
    <section className={`card approval no-print state-${state}`}>
      <h3>
        Conferma del risultato <span className={`badge ap-${state}`}>{APPROVAL_LABEL[state]}</span>
      </h3>
      {state === 'in_corso' ? (
        <p className="hint small">Le conferme si aprono quando tutti gli incontri hanno un risultato.</p>
      ) : (
        <p className="small">
          Risultato: <b>{result}</b>
        </p>
      )}

      {(['A', 'B'] as const).map((side) => (
        <div key={side} className="ap-row">
          <span className="ap-label">
            Capitano {match[side].teamName || side}
            {match[side].captain && <small className="muted"> · {match[side].captain}</small>}
          </span>
          {a[side] ? sigLine(a[side]!) : <span className="muted">{state === 'in_corso' ? '—' : 'in attesa'}</span>}
          <span className="ap-actions">
            {canConfirm(me, match, side) && (
              <button
                className="btn primary small"
                onClick={() =>
                  confirm(`Confermi il risultato ${result}?\nDopo la conferma la partita non sarà più modificabile.`) &&
                  update((m) => confirmSide(m, side, signature(me)))
                }
              >
                {mySide === side ? 'Conferma' : 'Conferma per conto'}
              </button>
            )}
            {canWithdraw(me, match, side) && (
              <button className="btn ghost small" onClick={() => update((m) => withdrawConfirmation(m, side))}>
                Ritira
              </button>
            )}
          </span>
        </div>
      ))}

      <div className="ap-row">
        <span className="ap-label">Convalida organizzatore</span>
        {a.validated ? sigLine(a.validated) : <span className="muted">—</span>}
        <span className="ap-actions">
          {canValidate(me, match) && (
            <button
              className="btn primary small"
              onClick={() =>
                confirm(
                  state === 'confermata'
                    ? 'Convalidare il risultato? Diventerà ufficiale.'
                    : 'Non tutti i capitani hanno confermato. Convalidare comunque il risultato?',
                ) && update((m) => validate(m, signature(me)))
              }
            >
              Convalida
            </button>
          )}
        </span>
      </div>

      {a.contested && (
        <div className="banner warn">
          <b>Contestata</b> da {a.contested.name} <small className="muted">· {fmtWhen(a.contested.at)}</small>
          <div>«{a.contested.note}»</div>
        </div>
      )}

      <div className="ap-footer">
        {canContest(me, match) && (
          <button
            className="btn ghost danger small"
            onClick={() => {
              const note = prompt('Motivo della contestazione');
              if (note?.trim()) update((m) => contest(m, signature(me), note.trim(), mySide ?? undefined));
            }}
          >
            Contesta il risultato
          </button>
        )}
        {canReopen(me, match) && (
          <button
            className="btn ghost small"
            onClick={() =>
              confirm('Riaprire la partita? Conferme, convalida e contestazione verranno annullate.') &&
              update((m) => reopen(m))
            }
          >
            Riapri partita
          </button>
        )}
      </div>
    </section>
  );
}
