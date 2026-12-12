import type { SlaClock, SlaSnapshot, TicketView } from "@helpdesk/core";
import { isOpen } from "@helpdesk/core";
import { duration } from "../format";

const STATE_TEXT: Record<SlaClock["state"], string> = {
  respecte: "Dans les délais",
  a_risque: "À risque",
  depasse: "Dépassé",
  atteint: "Respecté",
  manque: "Manqué",
};

function clockText(c: SlaClock): string {
  if (c.remainingMs === null) return STATE_TEXT[c.state];
  return c.remainingMs >= 0 ? `reste ${duration(c.remainingMs)}` : `dépassé de ${duration(c.remainingMs)}`;
}

/** L'horloge qui compte : la réponse tant qu'aucun agent n'a répondu, ensuite la résolution. */
export function activeClock(t: TicketView): { label: string; clock: SlaClock } {
  if (!t.firstResponseAt && isOpen(t.status)) return { label: "Réponse", clock: t.sla.response };
  return { label: "Résolution", clock: t.sla.resolution };
}

/**
 * La « mèche » : une barre qui se consume à mesure que l'échéance approche.
 * Sa couleur suit l'état SLA ; elle devient grise quand l'horloge est en pause.
 */
export function SlaFuse({ ticket, compact = false }: { ticket: TicketView; compact?: boolean }) {
  const { label, clock } = activeClock(ticket);
  const paused = ticket.sla.paused && label === "Résolution";
  const state = paused ? "pause" : clock.state;
  const pct = Math.round(clock.elapsedRatio * 100);
  return (
    <div className={`fuse fuse-${state}${compact ? " fuse-compact" : ""}`}>
      <div
        className="fuse-track"
        role="meter"
        aria-label={`Délai de ${label.toLowerCase()}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div className="fuse-fill" style={{ width: `${pct}%` }} />
      </div>
      <span className="fuse-text">
        {label} : {paused ? "en pause, en attente du demandeur" : clockText(clock)}
      </span>
    </div>
  );
}

export function SlaDetails({ sla }: { sla: SlaSnapshot }) {
  const row = (name: string, c: SlaClock) => (
    <div className="sla-row">
      <dt>{name}</dt>
      <dd>
        <span className={`dot dot-${c.state}`} aria-hidden /> {STATE_TEXT[c.state]}
        {c.remainingMs !== null && <span className="muted"> · {clockText(c)}</span>}
      </dd>
    </div>
  );
  return (
    <dl className="sla-details">
      {row("Première réponse", sla.response)}
      {row("Résolution", sla.resolution)}
      {sla.paused && <p className="muted small">L'échéance de résolution est en pause pendant l'attente du demandeur.</p>}
    </dl>
  );
}
