# Guide technique : comprendre et défendre le projet

Ce guide sert à comprendre le code assez bien pour l'expliquer en entretien, le modifier devant quelqu'un et
justifier chaque choix. Lis-le dans l'ordre, avec le code ouvert à côté.

## 1. L'idée en une phrase

Les règles métier (délais, statuts, droits) sont du TypeScript pur, isolé dans `packages/core`. L'API et la démo en
ligne ne font que brancher ce cœur sur un stockage différent.

```
            ┌────────────── packages/core ──────────────┐
            │ TicketService                              │
            │   ├─ permissions.ts  (qui peut faire quoi) │
            │   ├─ workflow.ts     (statuts permis)      │
            │   ├─ sla.ts          (échéances)           │
            │   └─ stats.ts        (tableau de bord)     │
            │ Repository (interface)                     │
            └───────────────▲──────────────▲─────────────┘
                            │              │
           SqliteRepository │              │ MemoryRepository
                  (apps/api)│              │ (tests, démo navigateur)
```

C'est le principe d'inversion des dépendances : le service dépend d'une interface (`Repository`), pas d'une base de
données précise.

## 2. Le trajet d'une requête

Exemple : un agent marque le billet 5 comme résolu.

1. **Interface** (`apps/web/src/pages/TicketDetail.tsx`) : le bouton appelle `api.changeStatus(5, "resolu")`.
2. **Client HTTP** (`apps/web/src/api/http.ts`) : envoie `PATCH /api/tickets/5/status` avec le jeton JWT dans
   l'en-tête `Authorization`.
3. **Authentification** (`apps/api/src/auth.ts`, `requireAuth`) : vérifie la signature du jeton, charge l'utilisateur.
4. **Route** (`apps/api/src/app.ts`) : appelle `svc.changeStatus(req.user, 5, req.body)`.
5. **Service** (`packages/core/src/service.ts`, `changeStatus`), dans cet ordre :
   - charge le billet ; s'il n'est pas visible pour cet utilisateur, répond « introuvable » ;
   - valide l'entrée avec zod ;
   - vérifie que la transition existe (`canTransition`) puis que ce rôle y a droit (`roleMayTransition`) ;
   - met à jour l'horloge SLA (pause et reprise), la date de résolution ;
   - enregistre, puis écrit une ligne d'historique.
6. **Erreurs** : si une règle échoue, le service lance une `DomainError`. Le gestionnaire central de `app.ts` la
   traduit en code HTTP (`errors.ts`) : 400 entrée invalide, 403 interdit, 404 introuvable, 409 transition impossible.

## 3. Les délais de service (sla.ts)

- Deux horloges par billet : **réponse** et **résolution**, calculées à partir de `createdAt` et de la priorité.
- Rien n'est stocké d'avance : l'état (`respecte`, `a_risque`, `depasse`, `atteint`, `manque`) est **calculé à la
  demande** à partir des dates. Avantage : changer la priorité recalcule tout automatiquement, sans tâche planifiée.
- **Pause** : en entrant dans « en attente », on note `slaPausedAt`. En sortant, on ajoute la durée à `slaPausedMs`.
  L'échéance de résolution est repoussée d'autant. La réponse, elle, n'est jamais mise en pause.
- « À risque » = moins de 25 % du délai restant (`AT_RISK_THRESHOLD`).
- Le service reçoit une **horloge injectée** (`now: () => Date`). Les tests avancent le temps (`advance(3.5)`) au lieu
  d'attendre : c'est ce qui rend les tests SLA rapides et fiables.

## 4. Les questions probables en entretien

**Pourquoi séparer le cœur métier ?**
Pour tester les règles sans base de données, et pour réutiliser le même code ailleurs : la démo en ligne en est la
preuve. Changer de base de données (PostgreSQL) ne demanderait qu'un nouveau `Repository`.

**Pourquoi répondre 404 au lieu de 403 quand un employé demande le billet d'un autre ?**
Un 403 confirmerait que le billet existe. Avec 404, on ne révèle rien.

**Comment l'API est-elle protégée ?**
Mots de passe hachés avec bcrypt, jamais stockés en clair. Jeton JWT signé, à durée limitée. Requêtes SQL
paramétrées (pas de concaténation, donc pas d'injection SQL). `helmet` pour les en-têtes de sécurité. Limite de 20
tentatives de connexion par 15 minutes. Validation de chaque entrée avec zod. Les erreurs 500 ne renvoient aucun
détail interne. Le même message pour « compte inexistant » et « mauvais mot de passe ».

**Pourquoi SQLite ?**
Zéro configuration, un seul fichier, parfait pour une petite équipe et pour la démo. Les limites sont écrites dans le
README.

**Qu'est-ce qui manque pour la production ?**
Transactions (une modification et son historique devraient être enregistrées ensemble), heures ouvrables, pièces
jointes, notifications par courriel, journalisation structurée, renouvellement des jetons.

**Pourquoi HashRouter ?**
GitHub Pages sert des fichiers statiques : une adresse comme `/billets/5` donnerait une erreur 404 au rechargement.
Avec `#/billets/5`, le serveur ne voit que la page d'accueil.

**Qu'as-tu fait toi-même et qu'a fait l'IA ?**
Réponds honnêtement. Exemple : « J'ai défini le besoin à partir de mon expérience de supervision, choisi les règles
(délais, rôles, pause SLA), relu tout le code et je l'ai modifié moi-même. L'IA a écrit la première version. » Pour que
cette réponse soit vraie, fais les exercices ci-dessous.

## 5. Exercices pour t'approprier le code

Fais-les toi-même, sans aide. Chacun touche une partie différente.

1. **Facile** : ajoute la catégorie « Téléphonie » (`types.ts`, `LABELS`). Vérifie qu'elle apparaît dans le formulaire.
2. **Facile** : change le délai de résolution « Haute » à 16 h. Quel test échoue ? Corrige-le.
3. **Moyen** : empêche un agent de résoudre un billet qui ne lui est pas assigné (`permissions.ts` ou `service.ts`).
   Écris le test d'abord.
4. **Moyen** : ajoute une route `GET /api/tickets/:id/history` qui renvoie seulement l'historique.
5. **Difficile** : enveloppe chaque opération du `SqliteRepository` dans une transaction, pour qu'une modification et
   sa ligne d'historique soient enregistrées ensemble ou pas du tout.

Après chaque exercice : `npm test`, puis `git commit` avec un message clair. L'historique Git montrera ton travail.

## 6. Commandes utiles

```bash
npm test                 # tous les tests
npx vitest               # tests en mode surveillance
npm run typecheck        # vérification des types
npm run dev:api          # API avec rechargement automatique
npm run dev:web          # interface sur http://localhost:5173
npm run build:demo       # build de la démo (sans serveur)
```
