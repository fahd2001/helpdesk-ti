import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "./styles.css";
import { SessionProvider, useSession } from "./api/context";
import { Layout } from "./components/Layout";
import { Login } from "./pages/Login";
import { TicketList } from "./pages/TicketList";
import { TicketDetail } from "./pages/TicketDetail";
import { NewTicket } from "./pages/NewTicket";
import { Dashboard } from "./pages/Dashboard";

function AppRoutes() {
  const { user } = useSession();
  if (!user) return <Login />;
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/billets" element={<TicketList />} />
        <Route path="/billets/:id" element={<TicketDetail />} />
        <Route path="/nouveau" element={<NewTicket />} />
        {user.role === "superviseur" && <Route path="/tableau-de-bord" element={<Dashboard />} />}
        <Route path="*" element={<Navigate to={user.role === "superviseur" ? "/tableau-de-bord" : "/billets"} replace />} />
      </Route>
    </Routes>
  );
}

// HashRouter : les adresses fonctionnent sur GitHub Pages, qui ne gère pas les routes côté serveur.
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SessionProvider>
      <HashRouter>
        <AppRoutes />
      </HashRouter>
    </SessionProvider>
  </StrictMode>,
);
