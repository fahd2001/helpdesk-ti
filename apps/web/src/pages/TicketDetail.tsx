import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import {
  LABELS,
  PRIORITIES,
  TRANSITIONS,
  roleMayTransition,
  type HistoryEntry,
  type Priority,
  type Status,
  type User,
} from "@helpdesk/core";
import { useLoad, useSession } from "../api/context";
import { CategoryTag, PriorityMark, StatusBadge } from "../components/Badges";
import { SlaDetails, SlaFuse } from "../components/Sla";
import { ago, dateTime, initials } from "../format";

const ACTION_TEXT: Record<Status, string> = {
  nouveau: "Remettre à nouveau",
  en_cours: "Prendre en charge",
  en_attente: "Attendre le demandeur",
  resolu: "Marquer comme résolu",
  ferme: "Fermer le billet",
};

function historyText(h: HistoryEntry, name: (id: string | null) => string): string {
  switch (h.action) {
    case "creation":
      return "a ouvert le billet";
    case "statut":
      return `a changé le statut : ${LABELS.status[h.from as Status]} → ${LABELS.status[h.to as Status]}`;
    case "priorite":
      return `a changé la priorité : ${LABELS.priority[h.from as Priority]} → ${LABELS.priority[h.to as Priority]}`;
    case "assignation":
      return h.to ? `a assigné le billet à ${name(h.to)}` : "a retiré l'assignation";
  }
}

export function TicketDetail() {
  const id = Number(useParams().id);
  const { api, user, bump } = useSession();
  const me = user!;
  const staff = me.role !== "employe";
  const detail = useLoad(() => api.getTicket(id), [id], 30_000);
  const users = useLoad(() => api.listUsers(), []);
  const [body, setBody] = useState("");
  const [internal, setInternal] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const userById = (uid: string | null) => users.data?.find((u: User) => u.id === uid);
  const name = (uid: string | null) => userById(uid)?.name ?? "quelqu'un";

  async function act(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      bump();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function sendComment(e: FormEvent) {
    e.preventDefault();
    await act(() => api.addComment(id, { body, internal }));
    setBody("");
    setInternal(false);
  }

  if (detail.error) {
    return (
      <section>
        <p className="error" role="alert">{detail.error}</p>
        <Link to="/billets">Retour aux billets</Link>
      </section>
    );
  }
  if (!detail.data) return <p className="muted">Chargement…</p>;
  const { ticket: t, comments, history } = detail.data;

  const nextStatuses = TRANSITIONS[t.status].filter((s) => roleMayTransition(me.role, t.status, s));
  const agents = users.data?.filter((u: User) => u.role !== "employe") ?? [];

  // Fil unique : commentaires et événements, dans l'ordre chronologique.
  const timeline = [
    ...comments.map((c) => ({ at: c.createdAt, kind: "comment" as const, c })),
    ...history.map((h) => ({ at: h.at, kind: "event" as const, h })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  return (
    <section className="detail">
      <header className="page-head detail-head">
        <div>
          <Link to="/billets" className="back">Billets</Link>
          <h1>
            <span className="ticket-id">#{t.id}</span> {t.title}
          </h1>
          <p className="ticket-meta">
            <StatusBadge status={t.status} />
            <PriorityMark priority={t.priority} />
            <CategoryTag category={t.category} />
            <span className="muted">Ouvert par {name(t.requesterId)}, {ago(t.createdAt)}</span>
          </p>
        </div>
      </header>

      {t.status !== "ferme" && <SlaFuse ticket={t} />}
      {error && <p className="error" role="alert">{error}</p>}

      <div className="detail-grid">
        <div>
          <article className="card description">
            <p>{t.description}</p>
          </article>

          <ol className="timeline">
            {timeline.map((item) =>
              item.kind === "comment" ? (
                <li key={`c${item.c.id}`} className={`msg${item.c.internal ? " msg-internal" : ""}`}>
                  <span className="avatar" aria-hidden>{initials(name(item.c.authorId))}</span>
                  <div className="msg-body">
                    <p className="msg-head">
                      <strong>{name(item.c.authorId)}</strong>
                      {item.c.internal && <span className="tag-internal">Note interne</span>}
                      <time dateTime={item.c.createdAt} className="muted">{dateTime(item.c.createdAt)}</time>
                    </p>
                    <p>{item.c.body}</p>
                  </div>
                </li>
              ) : (
                <li key={`h${item.h.id}`} className="event">
                  <span>
                    <strong>{name(item.h.actorId)}</strong> {historyText(item.h, name)}
                  </span>
                  <time dateTime={item.h.at} className="muted">{dateTime(item.h.at)}</time>
                </li>
              ),
            )}
          </ol>

          {t.status !== "ferme" && (
            <form className="card reply" onSubmit={sendComment}>
              <label htmlFor="reply">{staff ? "Répondre ou ajouter une note" : "Ajouter une précision"}</label>
              <textarea id="reply" rows={3} required value={body} onChange={(e) => setBody(e.target.value)} />
              <div className="reply-foot">
                {staff && (
                  <label className="check">
                    <input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} />
                    Note interne, invisible pour le demandeur
                  </label>
                )}
                <button className="btn btn-primary" disabled={busy || !body.trim()}>
                  {internal ? "Ajouter la note" : "Envoyer"}
                </button>
              </div>
            </form>
          )}
        </div>

        <aside className="panel">
          {nextStatuses.length > 0 && (
            <div className="panel-block">
              <h2>Actions</h2>
              <div className="actions">
                {nextStatuses.map((s) => (
                  <button key={s} className={`btn ${s === "resolu" ? "btn-primary" : ""}`} disabled={busy}
                    onClick={() => act(() => api.changeStatus(id, s))}>
                    {t.status === "resolu" && s === "en_cours"
                      ? me.role === "employe" ? "Le problème persiste" : "Rouvrir le billet"
                      : t.status === "en_attente" && s === "en_cours" ? "Reprendre le traitement" : ACTION_TEXT[s]}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="panel-block">
            <h2>Assignation</h2>
            {me.role === "superviseur" ? (
              <select value={t.assigneeId ?? ""} disabled={busy}
                onChange={(e) => act(() => api.assign(id, e.target.value || null))}>
                <option value="">Non assigné</option>
                {agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            ) : (
              <p>{t.assigneeId ? name(t.assigneeId) : <em className="muted">Personne pour l'instant</em>}</p>
            )}
            {me.role === "agent" && t.status !== "ferme" && t.assigneeId === me.id && (
              <button className="link" disabled={busy} onClick={() => act(() => api.assign(id, null))}>Libérer ce billet</button>
            )}
            {me.role === "agent" && t.status !== "ferme" && t.assigneeId === null && (
              <button className="btn" disabled={busy} onClick={() => act(() => api.assign(id, me.id))}>Me l'assigner</button>
            )}
          </div>

          {staff && t.status !== "ferme" && (
            <div className="panel-block">
              <h2>Priorité</h2>
              <select value={t.priority} disabled={busy}
                onChange={(e) => act(() => api.changePriority(id, e.target.value as Priority))}>
                {PRIORITIES.map((p) => <option key={p} value={p}>{LABELS.priority[p]}</option>)}
              </select>
            </div>
          )}

          <div className="panel-block">
            <h2>Délais de service</h2>
            <SlaDetails sla={t.sla} />
          </div>
        </aside>
      </div>
    </section>
  );
}
