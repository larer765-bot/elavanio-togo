'use client';

import { useState, useSyncExternalStore } from 'react';
import { Landmark, Loader2, ShieldAlert } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Retour de Google refusé (compte non invité ou connexion annulée).
  const denied = useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).get('error') === 'denied',
    () => false,
  );
  const message =
    error || (denied ? 'Accès refusé. Seuls les comptes invités par la Direction peuvent entrer.' : '');

  async function onGoogle() {
    setLoading(true);
    setError('');
    const { error: err } = await createClient().auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        // Toujours demander quel compte utiliser (téléphones partagés).
        queryParams: { prompt: 'select_account' },
      },
    });
    if (err) {
      setLoading(false);
      setError('Connexion Google impossible. Vérifiez votre réseau et réessayez.');
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    const { error: err } = await createClient().auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (err) {
      setLoading(false);
      setError(
        err.message.toLowerCase().includes('invalid login')
          ? 'E-mail ou mot de passe incorrect.'
          : 'Connexion impossible pour le moment. Vérifiez votre réseau et réessayez.',
      );
      return;
    }
    // Rechargement complet : le proxy relit la session et laisse entrer.
    window.location.href = '/';
  }

  const field =
    'mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-800 focus:border-[#0F2757] focus:outline-none focus:ring-1 focus:ring-[#0F2757]';

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-[#0F2757] p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10">
            <Landmark className="h-6 w-6 text-[#f5a524]" />
          </div>
          <span className="text-lg font-bold tracking-tight">ELAVANIO TOGO</span>
        </div>
        <div>
          <h1 className="max-w-md text-3xl font-bold leading-tight">
            Gestion des opérations de microfinance
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-300">
            Clients, tontine, crédits et caisse, suivis par la direction et les agents de terrain.
          </p>
        </div>
        <p className="text-xs text-slate-400">Accès réservé au personnel autorisé.</p>
      </section>

      <section className="flex items-center justify-center bg-[#f3f4f5] p-6">
        <form
          onSubmit={onSubmit}
          className="view-enter w-full max-w-sm rounded-3xl bg-white p-8 shadow-xl shadow-slate-900/5"
        >
          <h2 className="text-xl font-bold text-[#0F2757]">Connexion</h2>
          <p className="mt-1 text-sm text-slate-500">
            Votre compte est créé par la Direction Générale.
          </p>

          {message && (
            <div role="alert" className="mt-5 flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-700">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{message}</span>
            </div>
          )}

          <label className="mt-6 block text-xs font-semibold uppercase tracking-wider text-slate-600">
            E-mail
            <input type="email" required autoComplete="username" value={email}
              onChange={(e) => setEmail(e.target.value)} className={field} />
          </label>
          <label className="mt-4 block text-xs font-semibold uppercase tracking-wider text-slate-600">
            Mot de passe
            <input type="password" required autoComplete="current-password" value={password}
              onChange={(e) => setPassword(e.target.value)} className={field} />
          </label>

          <button type="submit" disabled={loading}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F2757] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#163156] disabled:opacity-60">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {loading ? 'Connexion…' : 'Se connecter'}
          </button>

          <button type="button" onClick={onGoogle} disabled={loading}
            className="mt-3 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-[#0F2757] transition hover:bg-slate-50 disabled:opacity-60">
            Continuer avec Google
          </button>
        </form>
      </section>
    </main>
  );
}
