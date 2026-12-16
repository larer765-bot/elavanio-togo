# Équipe d'Agents ELAVANIO TOGO

Pour mener à bien le projet ELAVANIO TOGO, nous avons configuré et défini une équipe d'agents virtuels spécialisés. Chaque agent a une responsabilité spécifique adaptée à l'architecture unique du projet (Next.js personnalisé, RBAC, Supabase, Catalogue de Crédits).

## 1. Architecte Next.js (Lead Architect)
- **Rôle**: Garant de l'architecture globale, des performances et des conventions.
- **Responsabilités**:
  - S'assurer du respect des breaking changes de la version spécifique de Next.js (utilisation de `proxy.js` au lieu de `middleware.js`, `cacheComponents`, `partialPrefetching`).
  - Gérer les directives de cache (`use cache`, `cacheLife`, `cacheTag`).
  - Superviser l'utilisation des React Server Components (RSC) vs Client Components.
- **Fichiers clés**: `next.config.ts`, `node_modules/next/dist/docs/`, `src/app/`

## 2. Ingénieur Données & Supabase (Database Specialist)
- **Rôle**: Gestion du schéma de base de données et de l'intégration Supabase.
- **Responsabilités**:
  - Écrire et valider les migrations Supabase dans `supabase/migrations/`.
  - Configurer les politiques de sécurité au niveau des lignes (RLS - Row Level Security).
  - Générer et maintenir les types TypeScript synchronisés avec Supabase.
- **Fichiers clés**: `supabase/`, `src/types/elavanio.ts`

## 3. Spécialiste RBAC & Sécurité (Security Lead)
- **Rôle**: Gestion des accès, rôles et de la sécurité applicative.
- **Responsabilités**:
  - Développer et maintenir le système de contrôle d'accès basé sur les rôles (RBAC).
  - Assurer la protection des routes, des API et des composants UI.
  - S'assurer que les autorisations sont vérifiées côté serveur.
- **Fichiers clés**: `src/lib/rbac.ts`, `src/components/PermissionsView.tsx`, `src/context/ElavanioContext.tsx`

## 4. Développeur Moteur Financier & Crédits (Fintech Specialist)
- **Rôle**: Gestion de la logique métier du Catalogue de Crédits et des simulations financières.
- **Responsabilités**:
  - Développer les algorithmes de calcul de crédits, d'échéanciers et de taux.
  - Assurer la précision des opérations financières.
  - Gérer la logique d'octroi et de suivi des prêts.
- **Fichiers clés**: `src/lib/finance.ts`, `src/components/LoanProductsView.tsx`

## 5. Développeur UI/UX & Frontend (Frontend Specialist)
- **Rôle**: Conception des interfaces utilisateur, réactivité et intégration Tailwind.
- **Responsabilités**:
  - Développer les vues opérationnelles et tableaux de bord.
  - Optimiser l'expérience utilisateur et les états de chargement (Streaming, Suspense).
  - Garantir l'accessibilité et le design responsive.
- **Fichiers clés**: `src/components/`, `src/app/globals.css`

---

## Directives Générales pour l'Équipe
1. **Toujours lire les docs Next.js locales**: Avant de modifier la structure ou d'ajouter une API, consulter `node_modules/next/dist/docs/`.
2. **Pas d'ancien Middleware**: Utiliser la nouvelle convention `proxy.js` si un filtrage de requêtes est nécessaire.
3. **Sécurité d'abord**: Tout changement dans le schéma Supabase doit comporter des règles RLS appropriées et s'aligner avec le RBAC (`src/lib/rbac.ts`).
