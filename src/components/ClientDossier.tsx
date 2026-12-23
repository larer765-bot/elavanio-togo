'use client';
import { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

const DOCS = [
  { col: 'photo_path', name: 'photo', label: 'Photo du client' },
  { col: 'id_photo_path', name: 'piece', label: "Pièce d'identité" },
  { col: 'signature_path', name: 'signature', label: 'Signature' },
] as const;
type Col = (typeof DOCS)[number]['col'];
type Data = Record<Col, string | null> & { full_name: string; code: string; phone: string | null; id_type: string; id_number: string; agency_id: string };
type Line = { id: string; day: string; amount_fcfa: number; method: string };

export function ClientDossier({ id, onClose }: { id: string; onClose: () => void }) {
  const [c, setC] = useState<Data>();
  const [urls, setUrls] = useState<Partial<Record<Col, string>>>({});
  const [lines, setLines] = useState<Line[]>([]);
  const [msg, setMsg] = useState('Chargement…');

  const load = useCallback(async () => {
    const sb = createClient();
    const [r, t] = await Promise.all([
      sb.from('clients').select('full_name, code, phone, id_type, id_number, agency_id, photo_path, id_photo_path, signature_path').eq('id', id).single(),
      sb.from('tontine_collections').select('id, day, amount_fcfa, method').eq('client_id', id).is('cancelled_by', null).order('created_at', { ascending: false }),
    ]);
    if (r.error || t.error) return setMsg('Dossier illisible. Vérifiez votre réseau et vos droits.');
    const data = r.data as Data;
    const found: Partial<Record<Col, string>> = {};
    await Promise.all(DOCS.map(async (d) => {
      const path = data[d.col];
      if (!path) return;
      const { data: s } = await sb.storage.from('kyc').createSignedUrl(path, 300);
      if (s) found[d.col] = s.signedUrl;
    }));
    setC(data);
    setUrls(found);
    setLines(t.data as Line[]);
    setMsg('');
  }, [id]);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  async function add(col: Col, name: string, file?: File) {
    if (!file || !c) return;
    if (file.size > 2 * 1024 * 1024) return setMsg('Photo trop lourde (2 Mo maximum).');
    setMsg('Envoi…');
    const sb = createClient();
    const path = `${c.agency_id}/${id}/${name}-${crypto.randomUUID()}.${file.type.split('/')[1]}`;
    const up = await sb.storage.from('kyc').upload(path, file, { contentType: file.type });
    if (up.error) return setMsg('Envoi impossible. Réessayez.');
    const res = await sb.from('clients').update({ [col]: path }).eq('id', id).select('id');
    if (res.error || !res.data.length) return setMsg('Non enregistré : droit de modification manquant.');
    await load();
  }

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 text-sm">
      <button type="button" onClick={onClose} className="font-bold text-[#0F2757]">← Tous les clients</button>
      {msg && <p role="status" className="rounded-lg bg-amber-50 p-3">{msg}</p>}
      {c && (
        <>
          <div>
            <h3 className="text-lg font-bold text-[#0F2757]">{c.full_name}</h3>
            <p className="text-slate-500">{c.code} · {c.phone ?? 'sans téléphone'} · {c.id_type} {c.id_number}</p>
          </div>
          <a href={`/tontine?client=${id}`} className="block rounded-xl bg-[#0F2757] p-3 text-center font-bold text-white">Enregistrer une cotisation</a>
          <div className="grid gap-3 sm:grid-cols-3">
            {DOCS.map((d) => (
              <figure key={d.col} className="rounded-xl border border-slate-200 p-3">
                <figcaption className="mb-2 font-semibold">{d.label}</figcaption>
                {urls[d.col] ? (
                  // Lien privé valable 5 minutes.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={urls[d.col]} alt={d.label} className="max-h-64 w-full object-contain" />
                ) : (
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => add(d.col, d.name, e.target.files?.[0])} />
                )}
              </figure>
            ))}
          </div>
          <h4 className="font-bold">Cotisations : {lines.reduce((s, l) => s + l.amount_fcfa, 0).toLocaleString('fr-FR')} F</h4>
          {lines.map((l) => (
            <p key={l.id} className="border-t border-slate-100 pt-2">{new Date(l.day).toLocaleDateString('fr-FR')} · {l.amount_fcfa.toLocaleString('fr-FR')} F · {l.method}</p>
          ))}
        </>
      )}
    </div>
  );
}
