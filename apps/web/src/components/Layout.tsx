import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { LABELS } from "@helpdesk/core";
import { useSession } from "../api/context";
import { initials } from "../format";

/** Lien de file : actif seulement si la vue demandée est celle affichée (NavLink ignore « ?vue= »). */
function QueueLink({ vue, children }: { vue: string; children: string }) {
  const loc = useLocation();
  const current = loc.pathname === "/billets" ? new URLSearchParams(loc.search).get("vue") ?? "tous" : null;
  return (
    <Link to={`/billets?vue=${vue}`} className={current === vue ? "active" : undefined} aria-current={current === vue ? "page" : undefined}>
      {children}
    </Link>
  );
}

export function Layout() {
  const { user, setUser, api, demo, bump } = useSession();
  const nav = useNavigate();
  if (!user) return null;
  const staff = user.role !== "employe";

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">
          <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden>
            <rect width="32" height="32" rx="7" fill="currentColor" />
            <path d="M8 20h16" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
            <path d="M8 20h9" stroke="#66d19e" strokeWidth="3" strokeLinecap="round" />
          </svg>
          <span>Helpdesk TI</span>
        </div>

        <NavLink to="/nouveau" className="btn btn-primary btn-block">Signaler un problème</NavLink>

        <nav className="queues" aria-label="Files de billets">
          {staff ? (
            <>
              <QueueLink vue="tous">Tous les billets</QueueLink>
              <QueueLink vue="non_assignes">Non assignés</QueueLink>
              <QueueLink vue="assignes_a_moi">Assignés à moi</QueueLink>
            </>
          ) : (
            <NavLink to="/billets" end>Mes billets</NavLink>
          )}
          {user.role === "superviseur" && <NavLink to="/tableau-de-bord">Tableau de bord</NavLink>}
        </nav>

        <div className="me">
          <span className="avatar" aria-hidden>{initials(user.name)}</span>
          <div>
            <strong>{user.name}</strong>
            <span className="muted small">{LABELS.role[user.role]}</span>
          </div>
        </div>

        {demo ? (
          <div className="demo-box">
            <label htmlFor="role">Voir l'application comme :</label>
            <select
              id="role"
              value={user.id}
              onChange={(e) => {
                setUser(demo.switchUser(e.target.value));
                nav("/billets");
              }}
            >
              {demo.demoUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({LABELS.role[u.role].toLowerCase()})
                </option>
              ))}
            </select>
            <button
              className="link small"
              onClick={async () => {
                await demo.reset();
                bump();
                nav("/billets");
              }}
            >
              Réinitialiser les données
            </button>
          </div>
        ) : (
          <button
            className="link small"
            onClick={() => {
              api.logout();
              setUser(null);
            }}
          >
            Se déconnecter
          </button>
        )}
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
