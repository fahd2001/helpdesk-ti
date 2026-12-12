import { Link, useSearchParams } from "react-router-dom";
import { LABELS, STATUSES, type ListQuery, type Status, type User } from "@helpdesk/core";
import { useLoad, useSession } from "../api/context";
import { PriorityMark, StatusBadge, CategoryTag } from "../components/Badges";
import { SlaFuse } from "../components/Sla";
import { ago } from "../format";

const TITLES: Record<string, string> = {
  tous: "Tous les billets",
  non_assignes: "Billets non assignés",
  assignes_a_moi: "Assignés à moi",
  mes_billets: "Mes billets",
};

export function TicketList() {
  const { api, user } = useSession();
  const [params, setParams] = useSearchParams();
  const staff = user!.role !== "employe";
  const scope = (staff ? params.get("vue") ?? "tous" : "mes_billets") as NonNullable<ListQuery["scope"]>;
  const status = (params.get("statut") || undefined) as Status | undefined;

  const tickets = useLoad(() => api.listTickets({ scope, status }), [scope, status], 30_000);
  const users = useLoad(() => api.listUsers(), []);
  const name = (id: string | null) => (id ? users.data?.find((u: User) => u.id === id)?.name ?? "…" : null);

  return (
    <section>
      <header className="page-head">
        <h1>{TITLES[scope]}</h1>
        <label className="filter">
          Statut
          <select
            value={status ?? ""}
            onChange={(e) => {
              const next = new URLSearchParams(params);
              if (e.target.value) next.set("statut", e.target.value);
              else next.delete("statut");
              setParams(next);
            }}
          >
            <option value="">Tous</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{LABELS.status[s]}</option>
            ))}
          </select>
        </label>
      </header>

      {tickets.error && <p className="error" role="alert">{tickets.error}</p>}
      {tickets.data && tickets.data.length === 0 && (
        <div className="empty">
          <p>Aucun billet ici.</p>
          {!staff && <Link className="btn btn-primary" to="/nouveau">Signaler un problème</Link>}
        </div>
      )}

      <ol className="tickets">
        {tickets.data?.map((t) => (
          <li key={t.id}>
            <Link to={`/billets/${t.id}`} className="ticket-row">
              <div className="ticket-main">
                <span className="ticket-id">#{t.id}</span>
                <span className="ticket-title">{t.title}</span>
                <span className="ticket-meta">
                  <CategoryTag category={t.category} />
                  <span>{staff ? `${name(t.requesterId) ?? ""}, ${ago(t.createdAt)}` : `Ouvert ${ago(t.createdAt)}`}</span>
                </span>
              </div>
              <div className="ticket-side">
                <StatusBadge status={t.status} />
                <PriorityMark priority={t.priority} />
                {staff && <span className="assignee">{name(t.assigneeId) ?? <em>Non assigné</em>}</span>}
              </div>
              {t.status !== "ferme" && <SlaFuse ticket={t} compact />}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
