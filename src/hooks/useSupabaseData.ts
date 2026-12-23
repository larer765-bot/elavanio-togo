import { createClient } from '@/lib/supabase/client';
import { useEffect, useState } from 'react';

export function useSupabaseData() {
  const supabase = createClient();
  const [data, setData] = useState({
    profile: null as any,
    notifications: [] as any[],
    loading: true,
  });

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setData({ profile: null, notifications: [], loading: false });
        return;
      }

      const [profileRes, notifsRes] = await Promise.all([
        supabase.from('profiles').select('*, roles(*)').eq('id', user.id).single(),
        supabase.from('notifications').select('*').eq('recipient_id', user.id).order('created_at', { ascending: false }),
      ]);

      setData({
        profile: profileRes.data,
        notifications: notifsRes.data || [],
        loading: false,
      });
    }
    load();
  }, [supabase]);

  return data;
}
