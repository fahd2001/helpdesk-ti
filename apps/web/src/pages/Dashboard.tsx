import { Link } from "react-router-dom";
import { LABELS, PRIORITIES, STATUSES } from "@helpdesk/core";
import { useLoad, useSession } from "../api/context";

export function Dashboard() {
  const { api } = useSession();
  const d = useLoad(() => api.dashboard(), [], 30_000);

  if (d.error) return <p className="error" role="alert">{d.error}</p>;
  if (!d.data) return <p className="muted">Chargement…</p>;
  const x = d.data;
  const open = x.byStatus.nouveau + x.byStatus.en_cours + x.byStatus.en_attente;
  const maxLoad = Math.max(1, ...x.agents.map((a) => a.open));

  return (
    <section>
      <header className="page-head">
        <h1>Tableau de bord</h1>
      </header>

      <div className="kpis">
        <div className={`kpi${x.breached ? " kpi-bad" : ""}`}>
          <strong>{x.breached}</strong>
          <span>billets hors délai</span>
        </div>
        <div className={`kpi${x.atRisk ? " kpi-warn" : ""}`}>
          <strong>{x.atRisk}</strong>
          <span>à risque, à traiter en premier</span>
        </div>
        <Link to="/billets?vue=non_assignes" className={`kpi${x.unassigned ? " kpi-warn" : ""}`}>
          <strong>{x.unassigned}</strong>
          <span>en attente d'un agent</span>
        </Link>
        <div className="kpi">
          <strong>{x.slaComplianceRate === null ? "—" : `${Math.round(x.slaComplianceRate * 100)} %`}</strong>
          <span>résolus dans les délais{x.avgResolutionHours !== null && `, en ${x.avgResolutionHours} h en moyenne`}</span>
        </div>
      </div>

      <div className="dash-grid">
        <article className="card">
          <h2>Charge par agent</h2>
          <table className="load">
            <thead>
              <tr><th scope="col">Agent</th><th scope="col">Ouverts</th><th scope="col">Résolus</th><th scope="col">Hors délai</th></tr>
            </thead>
            <tbody>
              {x.agents.map((a) => (
                <tr key={a.agentId}>
                  <th scope="row">{a.name}</th>
                  <td>
                    <span className="bar" style={{ width: `${(a.open / maxLoad) * 100}%` }} aria-hidden />
                    <span className="num">{a.open}</span>
                  </td>
                  <td>{a.resolved}</td>
                  <td className={a.breached ? "bad" : ""}>{a.breached}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </article>

        <article className="card">
          <h2>{open} billets ouverts, par priorité</h2>
          <ul className="dist">
            {[...PRIORITIES].reverse().map((p) => (
              <li key={p}>
                <span>{LABELS.priority[p]}</span>
                <span className="dist-track"><span className={`dist-fill prio-fill-${p}`}
                  style={{ width: `${open ? (x.openByPriority[p] / open) * 100 : 0}%` }} /></span>
                <strong>{x.openByPriority[p]}</strong>
              </li>
            ))}
          </ul>
          <h2 className="mt">Tous les billets, par statut</h2>
          <ul className="statuses">
            {STATUSES.map((s) => (
              <li key={s}>
                <Link to={`/billets?vue=tous&statut=${s}`}>
                  <strong>{x.byStatus[s]}</strong> {LABELS.status[s].toLowerCase()}
                </Link>
              </li>
            ))}
          </ul>
        </article>
      </div>
    </section>
  );
}
