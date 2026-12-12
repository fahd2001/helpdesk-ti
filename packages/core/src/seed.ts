import type { Category, Priority, Status, User } from "./types";
import type { Repository } from "./repository";
import { TicketService } from "./service";

export const DEMO_USERS: User[] = [
  { id: "u-emp-1", name: "Camille Tremblay", email: "camille@exemple.ca", role: "employe" },
  { id: "u-emp-2", name: "Karim Haddad", email: "karim@exemple.ca", role: "employe" },
  { id: "u-emp-3", name: "Sophie Gagnon", email: "sophie@exemple.ca", role: "employe" },
  { id: "u-agt-1", name: "Marc Lavoie", email: "marc@exemple.ca", role: "agent" },
  { id: "u-agt-2", name: "Inès Benali", email: "ines@exemple.ca", role: "agent" },
  { id: "u-sup-1", name: "Julie Roy", email: "julie@exemple.ca", role: "superviseur" },
];

interface Step {
  /** Heures avant « maintenant ». */
  h: number;
  by: string;
  do:
    | { status: Status }
    | { assign: string | null }
    | { comment: string; internal?: boolean }
    | { priority: Priority };
}

interface Scenario {
  h: number;
  by: string;
  title: string;
  description: string;
  category: Category;
  priority: Priority;
  steps?: Step[];
}

/** Billets réalistes, à des âges variés, pour montrer tous les états SLA. */
const SCENARIOS: Scenario[] = [
  {
    h: 0.5, by: "u-emp-2", category: "reseau", priority: "critique",
    title: "Plus d'accès Internet à tout le 3e étage",
    description: "Depuis 9 h, aucun poste du 3e étage n'accède à Internet. Le réseau interne fonctionne.",
  },
  {
    h: 0.9, by: "u-emp-3", category: "acces", priority: "haute",
    title: "Compte verrouillé après la mise à jour du mot de passe",
    description: "J'ai changé mon mot de passe ce matin et je ne peux plus ouvrir de session Windows.",
    steps: [{ h: 0.7, by: "u-agt-1", do: { assign: "u-agt-1" } }],
  },
  {
    h: 3.6, by: "u-emp-1", category: "materiel", priority: "haute",
    title: "Écran externe qui clignote sans arrêt",
    description: "Le deuxième écran clignote toutes les quelques secondes depuis hier. Câble HDMI déjà changé.",
  },
  {
    h: 6, by: "u-emp-2", category: "logiciel", priority: "moyenne",
    title: "Outlook ne synchronise plus le calendrier partagé",
    description: "Les rendez-vous ajoutés par l'équipe n'apparaissent plus dans mon calendrier depuis lundi.",
    steps: [
      { h: 5.5, by: "u-agt-2", do: { assign: "u-agt-2" } },
      { h: 5.4, by: "u-agt-2", do: { status: "en_cours" } },
      { h: 5.3, by: "u-agt-2", do: { comment: "Pouvez-vous me dire quelle version d'Outlook vous utilisez ? (Fichier > Compte Office)" } },
      { h: 5.2, by: "u-agt-2", do: { status: "en_attente" } },
    ],
  },
  {
    h: 30, by: "u-emp-1", category: "logiciel", priority: "haute",
    title: "Le logiciel de paie plante à l'export PDF",
    description: "Chaque export de bulletin en PDF ferme l'application. Bloquant pour la paie de vendredi.",
    steps: [
      { h: 29, by: "u-agt-1", do: { assign: "u-agt-1" } },
      { h: 28.5, by: "u-agt-1", do: { status: "en_cours" } },
      { h: 28, by: "u-agt-1", do: { comment: "Reproduit sur mon poste. Le problème vient du pilote d'impression PDF.", internal: true } },
    ],
  },
  {
    h: 50, by: "u-emp-3", category: "materiel", priority: "moyenne",
    title: "Clavier : plusieurs touches ne répondent plus",
    description: "Les touches E, R et T ne fonctionnent qu'une fois sur deux.",
    steps: [
      { h: 48, by: "u-sup-1", do: { assign: "u-agt-2" } },
      { h: 47, by: "u-agt-2", do: { status: "en_cours" } },
      { h: 46, by: "u-agt-2", do: { comment: "Un clavier de remplacement vous attend à l'accueil." } },
      { h: 45, by: "u-agt-2", do: { status: "resolu" } },
      { h: 40, by: "u-emp-3", do: { status: "ferme" } },
    ],
  },
  {
    h: 75, by: "u-emp-2", category: "acces", priority: "basse",
    title: "Accès au dossier partagé Marketing",
    description: "J'ai rejoint l'équipe Marketing et j'aurais besoin d'un accès en lecture au dossier partagé.",
    steps: [
      { h: 70, by: "u-agt-1", do: { assign: "u-agt-1" } },
      { h: 69, by: "u-agt-1", do: { comment: "Accès accordé en lecture. Déconnectez-vous puis reconnectez-vous." } },
      { h: 69, by: "u-agt-1", do: { status: "resolu" } },
    ],
  },
  {
    h: 100, by: "u-emp-1", category: "reseau", priority: "moyenne",
    title: "Wi-Fi très lent dans la salle de conférence B",
    description: "Les appels vidéo coupent dans la salle B. Ailleurs, tout fonctionne bien.",
    steps: [
      { h: 90, by: "u-agt-2", do: { assign: "u-agt-2" } },
      { h: 89, by: "u-agt-2", do: { status: "en_cours" } },
      { h: 20, by: "u-agt-2", do: { comment: "La borne de la salle B a été remplacée. Tests de débit concluants." } },
      { h: 19, by: "u-agt-2", do: { status: "resolu" } },
    ],
  },
  {
    h: 130, by: "u-emp-3", category: "logiciel", priority: "basse",
    title: "Installer le logiciel de dessin vectoriel",
    description: "Pour un projet de signalétique, j'aurais besoin d'un logiciel de dessin vectoriel.",
  },
];

/**
 * Remplit un dépôt avec les utilisateurs et les billets de démonstration.
 * Chaque action passe par le vrai service (droits, SLA, historique), avec une horloge contrôlée.
 */
/** Les utilisateurs DEMO_USERS doivent déjà exister dans le dépôt. */
export async function seedDemo(repo: Repository, now = new Date()) {
  let at = now;
  const svc = new TicketService(repo, () => at);
  const user = (id: string) => DEMO_USERS.find((u) => u.id === id)!;

  // Les étapes de tous les billets sont rejouées dans l'ordre chronologique.
  const created: { s: Scenario; id: number }[] = [];
  for (const s of [...SCENARIOS].sort((a, b) => b.h - a.h)) {
    at = new Date(now.getTime() - s.h * 3_600_000);
    const t = await svc.createTicket(user(s.by), s);
    created.push({ s, id: t.id });
  }
  const steps = created
    .flatMap(({ s, id }) => (s.steps ?? []).map((step) => ({ step, id })))
    .sort((a, b) => b.step.h - a.step.h);
  for (const { step, id } of steps) {
    at = new Date(now.getTime() - step.h * 3_600_000);
    const actor = user(step.by);
    const d = step.do;
    if ("status" in d) await svc.changeStatus(actor, id, d);
    else if ("assign" in d) await svc.assign(actor, id, { assigneeId: d.assign });
    else if ("priority" in d) await svc.changePriority(actor, id, d);
    else await svc.addComment(actor, id, { body: d.comment, internal: d.internal ?? false });
  }
}
