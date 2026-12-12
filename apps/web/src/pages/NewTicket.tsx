import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { CATEGORIES, LABELS, PRIORITIES, SLA_POLICY, type Category, type Priority } from "@helpdesk/core";
import { useSession } from "../api/context";

export function NewTicket() {
  const { api, bump } = useSession();
  const nav = useNavigate();
  const [form, setForm] = useState({ title: "", description: "", category: "logiciel" as Category, priority: "moyenne" as Priority });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const policy = SLA_POLICY[form.priority];

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const t = await api.createTicket(form);
      bump();
      nav(`/billets/${t.id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <section className="narrow">
      <header className="page-head">
        <h1>Signaler un problème</h1>
      </header>
      <form className="card form" onSubmit={submit}>
        <label>
          Titre
          <input required minLength={5} maxLength={120} placeholder="Ex. : L'imprimante du 2e étage est hors ligne"
            value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </label>
        <label>
          Description
          <textarea required minLength={10} rows={6}
            placeholder="Que se passe-t-il ? Depuis quand ? Qu'avez-vous déjà essayé ?"
            value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </label>
        <div className="form-row">
          <label>
            Catégorie
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as Category })}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{LABELS.category[c]}</option>)}
            </select>
          </label>
          <label>
            Urgence
            <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })}>
              {PRIORITIES.map((p) => <option key={p} value={p}>{LABELS.priority[p]}</option>)}
            </select>
          </label>
        </div>
        <p className="hint">
          Avec cette urgence, un agent vous répond en moins de {policy.responseH} h, et le problème est réglé en moins
          de {policy.resolutionH} h.
        </p>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? "Envoi…" : "Envoyer le billet"}</button>
      </form>
    </section>
  );
}
