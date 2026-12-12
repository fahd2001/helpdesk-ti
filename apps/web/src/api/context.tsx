import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { User } from "@helpdesk/core";
import type { ApiClient, DemoControls } from "./client";
import { DemoClient } from "./demo";
import { HttpClient } from "./http";

const IS_DEMO = import.meta.env.VITE_DEMO === "true";

interface Session {
  api: ApiClient;
  demo: DemoControls | null;
  user: User | null;
  setUser(u: User | null): void;
  /** Incrémenté après chaque modification : les pages s'en servent pour recharger. */
  version: number;
  bump(): void;
}

const Ctx = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const api = useMemo<ApiClient>(() => (IS_DEMO ? new DemoClient() : new HttpClient()), []);
  const [user, setUser] = useState<User | null>(api.currentUser());
  const [version, setVersion] = useState(0);
  const bump = useCallback(() => setVersion((v) => v + 1), []);
  const demo = api instanceof DemoClient ? api : null;
  return <Ctx.Provider value={{ api, demo, user, setUser, version, bump }}>{children}</Ctx.Provider>;
}

export function useSession() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useSession hors de SessionProvider");
  return s;
}

/** Charge une donnée et la recharge quand ses dépendances changent ou après une modification. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[], pollMs?: number) {
  const { version } = useSession();
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!pollMs) return;
    const id = setInterval(() => setTick((t) => t + 1), pollMs);
    return () => clearInterval(id);
  }, [pollMs]);

  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    fn().then(
      (data) => alive && setState({ data, loading: false }),
      (e: Error) => alive && setState({ error: e.message, loading: false }),
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version, tick]);

  return state;
}
