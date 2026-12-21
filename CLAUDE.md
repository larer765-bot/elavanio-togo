# ELAVANIO TOGO — passation (21/12/2026)

Application de microfinance (Togo). Propriétaire : Kifwhite, freelance autodidacte, répondre en français, direct, sans flatterie, code complet avec chemin du fichier, une seule solution recommandée, signaler tout risque (sécurité, données clients, coûts).
Contraintes : connexion et matériel limités au Togo, usage mobile par les agents, paiements internationaux difficiles.

## Règles absolues
- Travailler sur la branche `refonte`, jamais directement sur `main`.
- Ne supprimer aucune donnée existante. Aucune clé secrète dans le code ni dans le navigateur (`SUPABASE_SERVICE_ROLE_KEY` = serveur uniquement, via variables Vercel « Sensitive »).
- Ne jamais déclarer une fonctionnalité terminée sans l'avoir testée. Dire ce qui est testé et ce qui ne l'est pas.

## Stack et accès
Next.js 16 (proxy.ts, cacheComponents), React 19, TypeScript, Tailwind 4, Supabase.
- Dépôt : github.com/larer765-bot/elavanio-togo (à passer en PRIVÉ — il est public)
- Supabase : projet `dzjtwmlaenlswwpyisxd` (eu-west-1). Vercel : projet `prj_btssmLVRhcOEGvhuKnoxnyugB4Qp`, équipe `team_9fJDz24qTQxmKtzltaFRj8nI`. Variables NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY déjà créées.

## État
FAIT et vérifié (tsc, eslint 0 erreur, build OK) :
- Connexion e-mail + mot de passe (`src/app/login/page.tsx`), `src/proxy.ts` (redirige vers /login), faux login et « accès rapide » supprimés, déconnexion réelle.
- Menu réduit à 12 entrées sans doublons, page « Crédit spécial » (catégorie SPECIAL), menu latéral coulissant au survol, animations sobres.
- Base Supabase (migrations 0001, 0003, 0004 appliquées) : roles, role_permissions, staff_invites (accès sur invitation, trigger sur auth.users), profiles, agencies (durée d'ancienneté du crédit spécial par agence), zones, clients (pièce obligatoire, unique, parrainage), loans (crédit spécial réservé aux clients fidèles), cash_transactions (ajout seul), cash_closures (pas d'auto-validation), permission_grants + permission_history, bucket privé `kyc`. RLS partout, `has_perm(module, action)`.
- Tests SQL sur la vraie base (17/17, transaction annulée) : cloisonnement par agent, doublons de pièce, crédit spécial, caisse immuable, droits individuels + historique.
- `src/components/ClientsLive.tsx` : clients réels (compile, NON testé contre Supabase).

PAS FAIT :
1. Brancher crédits, remboursements, encaissements, décaissements, clôtures de caisse sur Supabase (écrans encore sur données démo `src/context/ElavanioContext.tsx` + `src/data/seed.ts`).
2. Page de gestion des permissions avec historique ; espaces Direction / RH / Agents / Caissiers.
3. Supprimer le sélecteur d'employé de démo (switchCurrentEmployee) dans AppShell : faille tant que les données sont locales.
4. Créer des comptes depuis l'app (route serveur + clé service role).
5. Photos : compression côté client, signature électronique, reçus imprimables, GPS réel, arrêté de caisse (fonctions du prototype `index.html` FinCore, à intégrer sans son faux « score IA » ni son faux GPS).
6. Exporter dans `supabase/migrations/` les migrations 0003 et 0004 (appliquées en base mais absentes du dépôt ; 0001 dans le dépôt est aligné).
7. Unifier la formule d'échéancier : `src/lib/finance.ts` vs `src/utils/export.ts` (formules différentes). Demander au client : taux mensuel, annuel ou forfaitaire ? « Client fidèle » = ancienneté minimale (hypothèse actuelle).
8. Zones de départ du seed (Lomé Centre…) ≠ zones réelles (Bauris, Christauble).
9. Test de bout en bout dans un navigateur.

## Pour démarrer les tests
Aucun compte n'existe. Voir les 3 étapes SQL : insérer une agence et une invitation DG dans staff_invites avec l'e-mail du propriétaire, créer l'utilisateur dans Supabase (Authentication > Users), puis `update profiles set agency_id = (select id from agencies limit 1)`. Premiers e-mails (Kifwhite et Martine, DG) encore à fournir.
