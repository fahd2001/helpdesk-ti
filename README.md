# Helpdesk TI

[![CI](https://github.com/fahd2001/helpdesk-ti/actions/workflows/ci.yml/badge.svg)](https://github.com/fahd2001/helpdesk-ti/actions/workflows/ci.yml)

Application de soutien informatique : les employés signalent un problème, les agents le règlent, et le superviseur
s'assure que chaque billet est traité dans les délais promis.

**[Essayer la démo en ligne](https://fahd2001.github.io/helpdesk-ti/)** : aucun compte nécessaire. Choisissez un rôle
(employé, agent ou superviseur) et changez-en à tout moment pour voir l'application de chaque point de vue.

## Ce que fait l'application

| Rôle | Ce qu'il peut faire |
|---|---|
| Employé | Signaler un problème, suivre ses billets, répondre à l'agent, confirmer la solution ou rouvrir le billet |
| Agent de soutien | Voir toutes les files, prendre un billet libre, répondre, écrire des notes internes, changer le statut et la priorité |
| Superviseur | Tout ce que fait l'agent, plus répartir les billets entre les agents et suivre le tableau de bord de l'équipe |

**Délais de service (SLA).** Chaque billet a deux échéances calculées selon sa priorité : la première réponse et la
résolution. Une barre sous chaque billet se remplit à mesure que l'échéance approche : verte, orange sous 25 % du temps
restant, rouge une fois dépassée.

| Priorité | Première réponse | Résolution |
|---|---|---|
| Critique | 1 h | 4 h |
| Haute | 4 h | 24 h |
| Moyenne | 8 h | 72 h |
| Basse | 24 h | 120 h |

Quand l'agent attend une information du demandeur (statut « en attente »), l'échéance de résolution est mise en pause :
l'équipe n'est pas pénalisée pour un délai qui ne dépend pas d'elle.

**Tableau de bord.** Billets hors délai, billets à risque, billets sans agent, taux de résolution dans les délais,
délai moyen et charge de travail par agent.

## Architecture

```
packages/core   Cœur métier en TypeScript pur : règles SLA, cycle de vie, droits, statistiques
apps/api        API REST : Express, SQLite, authentification JWT
apps/web        Interface : React, TypeScript, Vite
```

Le choix principal : **toutes les règles métier vivent dans `packages/core`**, sans dépendance à Express, à SQLite ni à
React. Le service reçoit un `Repository` (une interface) et une horloge :

- l'API lui fournit un dépôt SQLite ;
- les tests et la démo en ligne lui fournissent un dépôt en mémoire.

Conséquence : la démo sur GitHub Pages exécute **exactement le même code** que le serveur, et les règles sont testées
sans base de données ni réseau, avec une horloge contrôlée.

Points à noter :

- **Machine à états** : les transitions de statut permises sont déclarées dans un seul tableau (`workflow.ts`).
  Toute autre transition est refusée avec un code 409.
- **Droits centralisés** : toutes les règles d'accès sont dans `permissions.ts`. Un employé qui demande le billet d'un
  autre reçoit « introuvable » plutôt qu'« interdit », pour ne pas révéler son existence.
- **Notes internes** : filtrées côté serveur, jamais envoyées au navigateur d'un employé.
- **Historique** : chaque changement (statut, assignation, priorité) est journalisé avec son auteur et l'heure.
- **Sécurité de l'API** : mots de passe hachés (bcrypt), requêtes SQL paramétrées, en-têtes de sécurité (helmet),
  limite de tentatives de connexion, validation de chaque entrée (zod), erreurs 500 sans détail interne.

## Tests

26 tests automatisés (Vitest et Supertest), lancés à chaque `push` par GitHub Actions, avec la vérification des
types, le build et la construction de l'image Docker.

```bash
npm test
```

Ils couvrent les échéances SLA et leur pause, la machine à états, les droits de chaque rôle, le tableau de bord et un
parcours complet par l'API (connexion, création, prise en charge, réponse, résolution, fermeture).

## Lancer le projet

Prérequis : Node.js 20 ou plus.

```bash
npm install
cp apps/api/.env.example apps/api/.env   # puis remplacez JWT_SECRET
npm run dev:api                          # API sur http://localhost:4000
npm run dev:web                          # interface sur http://localhost:5173
```

Au premier démarrage, la base est remplie avec des comptes de démonstration (mot de passe : `demo1234`) :
`camille@exemple.ca` (employée), `marc@exemple.ca` (agent), `julie@exemple.ca` (superviseure).

Avec Docker, l'API et l'interface tournent dans un seul conteneur :

```bash
docker build -t helpdesk-ti .
docker run -p 4000:4000 -e JWT_SECRET=$(openssl rand -hex 32) -v helpdesk-data:/data helpdesk-ti
```

## API

| Méthode | Route | Rôle requis |
|---|---|---|
| POST | `/api/auth/login` | public |
| GET | `/api/tickets?scope=&status=` | tous (un employé ne voit que les siens) |
| POST | `/api/tickets` | tous |
| GET | `/api/tickets/:id` | demandeur ou agent |
| POST | `/api/tickets/:id/comments` | demandeur ou agent (notes internes : agents) |
| PATCH | `/api/tickets/:id/status` | selon la machine à états et le rôle |
| PATCH | `/api/tickets/:id/assignee` | agent (pour lui-même) ou superviseur |
| PATCH | `/api/tickets/:id/priority` | agent ou superviseur |
| GET | `/api/dashboard` | superviseur |

## Limites connues

- Les délais sont en heures calendaires, pas en heures ouvrables.
- Pas de pièces jointes ni de notifications par courriel.
- SQLite convient à une petite équipe ; pour plus de charge, le `Repository` permet de passer à PostgreSQL sans toucher
  aux règles métier.

## Auteur

Fahd Mammou, [portfolio](https://fahd2001.github.io) · [LinkedIn](https://www.linkedin.com/in/fahdmammou)

Développé avec l'assistance de l'IA (Claude, d'Anthropic). Le [guide technique](docs/GUIDE.md) explique chaque choix
de conception.
