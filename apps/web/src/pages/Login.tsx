import { useState, type FormEvent } from "react";
import { LABELS } from "@helpdesk/core";
import { useSession } from "../api/context";

const ROLE_HELP = {
  employe: "Signale un problème et suit ses billets.",
  agent: "Prend les billets en charge et répond aux employés.",
  superviseur: "Répartit le travail et suit les délais de l'équipe.",
} as const;

export function Login() {
  const { api, demo, setUser } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setUser(await api.login(email, password));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <div className="login-intro">
        <h1>Helpdesk TI</h1>
        <p>
          Les employés signalent un problème informatique, les agents le règlent, et le superviseur s'assure que
          chaque billet est traité dans les délais promis.
        </p>
        {demo && (
          <p className="muted">
            Démo en ligne : tout fonctionne dans votre navigateur, sans compte. Choisissez un rôle pour commencer ;
            vous pourrez en changer à tout moment.
          </p>
        )}
      </div>

      {demo ? (
        <ul className="role-pick">
          {(["employe", "agent", "superviseur"] as const).map((role) => {
            const u = demo.demoUsers.find((x) => x.role === role)!;
            return (
              <li key={role}>
                <button onClick={() => setUser(demo.switchUser(u.id))}>
                  <strong>{LABELS.role[role]}</strong>
                  <span>{u.name}</span>
                  <span className="muted">{ROLE_HELP[role]}</span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <form className="card login-form" onSubmit={submit}>
          <label>
            Adresse courriel
            <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label>
            Mot de passe
            <input type="password" autoComplete="current-password" required value={password}
              onChange={(e) => setPassword(e.target.value)} />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn btn-primary" disabled={busy}>{busy ? "Connexion…" : "Se connecter"}</button>
        </form>
      )}
    </div>
  );
}
