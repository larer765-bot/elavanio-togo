'use client';

import { useEffect, useState } from 'react';
import { Loader2, ShieldAlert, UserPlus } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { ClientDossier } from '@/components/ClientDossier';

type IdType = 'ANID' | 'CNI' | 'ELECTEUR' | 'PASSEPORT';
const ID_LABELS: Record<IdType, string> = {
  ANID: 'Carte ANID',
  CNI: 'Carte nationale (CNI)',
  ELECTEUR: "Carte d'électeur",
  PASSEPORT: 'Passeport',
};

interface Me { id: string; full_name: string; agency_id: string | null }
interface Row {
  id: string; code: string; full_name: string; phone: string | null;
  id_type: IdType; id_number: string; member_since: string; status: string;
  referrer_client_id: string | null;
}

const MAX_PHOTO = 2 * 1024 * 1024;

export function ClientsLive() {
  const [me, setMe] = useState<Me | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ full_name: '', phone: '', id_type: 'CNI' as IdType, id_number: '', referrer: '' });
  const [photo, setPhoto] = useState<File | null>(null);

  const [face, setFace] = useState<File | null>(null);
  const [signature, setSignature] = useState<File | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let off = false;
    (async () => {
      const sb = createClient();
      const { data: u } = await sb.auth.getUser();
      if (!u.user || off) return;
      const [p, c] = await Promise.all([
        sb.from('profiles').select('id, full_name, agency_id').eq('id', u.user.id).single(),
        sb.from('clients')
          .select('id, code, full_name, phone, id_type, id_number, member_since, status, referrer_client_id')
          .order('created_at', { ascending: false }),
      ]);
      if (off) return;
      if (p.data) setMe(p.data as Me);
      if (c.error) setError('Lecture impossible : vous n’avez peut-être pas le droit de consulter les clients.');
      else setRows((c.data ?? []) as Row[]);
      setLoading(false);
    })();
    return () => { off = true; };
  }, [version]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!me?.agency_id) return setError("Votre compte n'est rattaché à aucune agence. Demandez à la Direction.");
    if (!photo) return setError("La photo de la pièce d'identité est obligatoire pour tous les clients, y compris parrainés.");
    if (!face || !signature) return setError('La photo du client et la signature sont obligatoires.');
    if ([photo, face, signature].some((x) => x.size > MAX_PHOTO)) return setError('Photo trop lourde (2 Mo maximum). Reprenez-la en qualité réduite.');
    setSaving(true);
    const sb = createClient();
    const id = crypto.randomUUID();
    const path = `${me.agency_id}/${id}/piece.${photo.type === 'image/png' ? 'png' : photo.type === 'image/webp' ? 'webp' : 'jpg'}`;
    const up = await sb.storage.from('kyc').upload(path, photo, { contentType: photo.type });
    if (up.error) { setSaving(false); return setError("Envoi de la photo impossible. Vérifiez votre réseau et vos droits."); }
    const extra: string[] = [];
    for (const [name, file] of [['photo', face], ['signature', signature]] as const) {
      const p = `${me.agency_id}/${id}/${name}.${file.type.split('/')[1]}`;
      const r = await sb.storage.from('kyc').upload(p, file, { contentType: file.type });
      if (r.error) { setSaving(false); return setError('Envoi des photos impossible. Vérifiez votre réseau.'); }
      extra.push(p);
    }
    const ins = await sb.from('clients').insert({
      id, full_name: f.full_name.trim(), phone: f.phone.trim() || null,
      agency_id: me.agency_id, assigned_agent_id: me.id,
      id_type: f.id_type, id_number: f.id_number.trim(),
      referrer_client_id: f.referrer || null, id_photo_path: path,
      photo_path: extra[0], signature_path: extra[1],
    });
    setSaving(false);
    if (ins.error) {
      return setError(
        ins.error.code === '23505' ? "Cette pièce d'identité est déjà enregistrée pour un autre client."
        : ins.error.code === '42501' ? "Vous n'avez pas le droit d'ajouter ce client."
        : "Enregistrement impossible : vérifiez les champs (numéro de pièce d'au moins 4 caractères).",
      );
    }
    setF({ full_name: '', phone: '', id_type: 'CNI', id_number: '', referrer: '' });
    setPhoto(null); setFace(null); setSignature(null); setOpen(false); setLoading(true); setVersion((v) => v + 1);
  }

  const input = 'mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-[#0F2757] focus:outline-none focus:ring-1 focus:ring-[#0F2757]';
  const label = 'block text-[11px] font-semibold uppercase tracking-wider text-slate-600';

  if (selected) return <ClientDossier id={selected} onClose={() => setSelected(null)} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0F2757]">Clients & KYC</h2>
          <p className="text-xs text-slate-500">Chaque client, parrainé ou non, fournit les mêmes pièces d&apos;identification.</p>
        </div>
        <button type="button" onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-2 rounded-xl bg-[#0F2757] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#163156]">
          <UserPlus className="h-4 w-4" /> Nouveau client
        </button>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-700">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" /><span>{error}</span>
        </div>
      )}

      {open && (
        <form onSubmit={onSubmit} className="view-enter grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
          <label className={label}>Nom complet
            <input required className={input} value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></label>
          <label className={label}>Téléphone
            <input className={input} inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
          <label className={label}>Type de pièce
            <select className={input} value={f.id_type} onChange={(e) => setF({ ...f, id_type: e.target.value as IdType })}>
              {Object.entries(ID_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select></label>
          <label className={label}>Numéro de la pièce
            <input required minLength={4} className={input} value={f.id_number} onChange={(e) => setF({ ...f, id_number: e.target.value })} /></label>
          <label className={label}>Parrainé par (facultatif)
            <select className={input} value={f.referrer} onChange={(e) => setF({ ...f, referrer: e.target.value })}>
              <option value="">— Aucun parrain —</option>
              {rows.map((r) => <option key={r.id} value={r.id}>{r.code} · {r.full_name}</option>)}
            </select></label>
          <label className={label}>Photo de la pièce (2 Mo max)
            <input required type="file" accept="image/jpeg,image/png,image/webp" capture="environment"
              className={input} onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} /></label>
          <label className={label}>Photo du client
            <input required type="file" accept="image/jpeg,image/png,image/webp" capture="user"
              className={input} onChange={(e) => setFace(e.target.files?.[0] ?? null)} /></label>
          <label className={label}>Photo de la signature
            <input required type="file" accept="image/jpeg,image/png,image/webp" capture="environment"
              className={input} onChange={(e) => setSignature(e.target.files?.[0] ?? null)} /></label>
          <div className="sm:col-span-2">
            <button type="submit" disabled={saving}
              className="flex items-center gap-2 rounded-xl bg-[#f5a524] px-5 py-2.5 text-xs font-bold text-[#0F2757] transition hover:brightness-95 disabled:opacity-60">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Enregistrer le client
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
            <tr><th className="p-3">Code</th><th className="p-3">Nom</th><th className="p-3">Pièce</th><th className="p-3">Membre depuis</th><th className="p-3">Statut</th></tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={5} className="p-6 text-center text-slate-400">Chargement…</td></tr>}
            {!loading && rows.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-slate-400">Aucun client enregistré.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-slate-100">
                <td className="p-3 font-mono text-[11px]">{r.code}</td>
                <td className="p-3 font-semibold text-slate-800"><button type="button" onClick={() => setSelected(r.id)} className="text-left font-semibold text-[#0F2757] underline">{r.full_name}</button>{r.referrer_client_id && <span className="ml-2 rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-medium text-sky-700">parrainé</span>}</td>
                <td className="p-3">{ID_LABELS[r.id_type]} · {r.id_number}</td>
                <td className="p-3">{new Date(r.member_since).toLocaleDateString('fr-FR')}</td>
                <td className="p-3">{r.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
