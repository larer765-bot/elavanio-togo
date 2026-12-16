'use client';

import React, { useState } from 'react';
import { Lock, UserCheck, ShieldAlert } from 'lucide-react';
import { useElavanio } from '@/context/ElavanioContext';

export function LoginScreen() {
  const [identifier, setIdentifier] = useState('ELV-001');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState('');
  const { login, state } = useElavanio();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = login(identifier, password);
    if (!ok) {
      setError('Matricule ou identifiant inconnu / compte inactif.');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0F2757] p-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-2xl">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0F2757]/10 text-[#0F2757]">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#0F2757]">
            ELAVANIO TOGO
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Plateforme sécurisée de gestion des opérations de microfinance
          </p>
        </div>

        {error && (
          <div className="mt-6 flex items-center gap-2 rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-700">
            <ShieldAlert className="h-4 w-4 shrink-0 text-rose-500" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Matricule ou Email agent
            </label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="ex: ELV-001 ou martine@elavaniotogo.tg"
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-800 placeholder-slate-400 focus:border-[#0F2757] focus:outline-none focus:ring-1 focus:ring-[#0F2757]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Mot de passe sécurisé
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-800 placeholder-slate-400 focus:border-[#0F2757] focus:outline-none focus:ring-1 focus:ring-[#0F2757]"
            />
          </div>

          <button
            type="submit"
            className="mt-2 w-full rounded-xl bg-[#0F2757] px-4 py-3 text-sm font-bold text-white shadow-lg shadow-[#0F2757]/20 transition hover:bg-[#163156]"
          >
            Se connecter en toute sécurité
          </button>
        </form>

        <div className="mt-8 rounded-2xl border border-slate-100 bg-slate-50 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Accès rapide (Développement) :
          </p>
          <div className="mt-2 grid grid-cols-1 gap-2">
            {state.employees.map((emp) => (
              <button
                key={emp.id}
                type="button"
                onClick={() => {
                  setIdentifier(emp.matricule);
                  setPassword('admin123');
                  login(emp.matricule, 'admin123');
                }}
                className="flex w-full items-center gap-3 rounded-lg border border-slate-200 bg-white p-3 text-left text-xs transition hover:border-[#0F2757] hover:shadow-sm"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                  {emp.fullName.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-slate-800">{emp.fullName}</p>
                  <p className="truncate text-[10px] text-slate-500">{emp.title}</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        <p className="mt-6 text-center text-[10px] text-slate-400">
          Sécurité renforcée RBAC & Chiffrement — ELAVANIO TOGO © 2026
        </p>
      </div>
    </div>
  );
}
