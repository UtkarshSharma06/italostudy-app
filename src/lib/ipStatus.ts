import { supabase } from '@/integrations/supabase/client';

/** Looks up the visitor's IP and whether it is banned. Never blocks a sign-up when the lookup itself fails. */
export async function checkIpStatus(): Promise<{ isBanned: boolean; ip: string | null; country: string | null }> {
  try {
    let ip: string | null = null;
    let country: string | null = null;
    try {
      const geo = await (await fetch('https://api.country.is/')).json();
      ip = geo.ip;
      country = geo.country; // 2-letter code like 'PK'
    } catch {
      const geo = await (await fetch('https://ipapi.co/json/')).json();
      ip = geo.ip;
      country = geo.country_name;
    }
    if (!ip) return { isBanned: false, ip: null, country: null };
    const { data } = await (supabase as any).rpc('check_ip_banned', { check_ip: ip });
    return { isBanned: data === true, ip, country };
  } catch (error) {
    console.error('IP check failed', error);
    return { isBanned: false, ip: null, country: null };
  }
}
