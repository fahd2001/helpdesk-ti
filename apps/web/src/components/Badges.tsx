import { LABELS, type Category, type Priority, type Status } from "@helpdesk/core";

export const StatusBadge = ({ status }: { status: Status }) => (
  <span className={`badge status-${status}`}>{LABELS.status[status]}</span>
);

const PRIORITY_MARK: Record<Priority, number> = { basse: 1, moyenne: 2, haute: 3, critique: 4 };

/** Quatre crans : la priorité se lit d'un coup d'œil, sans dépendre de la couleur seule. */
export const PriorityMark = ({ priority }: { priority: Priority }) => (
  <span className={`prio prio-${priority}`} title={`Priorité ${LABELS.priority[priority].toLowerCase()}`}>
    <span className="prio-bars" aria-hidden>
      {[1, 2, 3, 4].map((i) => (
        <i key={i} className={i <= PRIORITY_MARK[priority] ? "on" : ""} />
      ))}
    </span>
    {LABELS.priority[priority]}
  </span>
);

export const CategoryTag = ({ category }: { category: Category }) => (
  <span className="cat">{LABELS.category[category]}</span>
);
