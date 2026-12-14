// Public client key; database RLS is the security boundary.
export const SUPABASE_URL = "https://tyvwhyobokwbwiapdoew.supabase.co";
export const SUPABASE_KEY = "sb_publishable_tSc4T8_ObeuGrbHecSc-2w_ZmFxep2m";
export async function loadEvents(signal) {
  const endpoint = SUPABASE_URL + '/rest/v1/radar_events?select=id,title,description,city,venue,latitude,longitude,kind,category,starts_at,ends_at,min_age,max_age,price_czk,environment,image_url,source_url,verified_at&order=starts_at.asc.nullslast&limit=1000';
  const response = await fetch(endpoint,{headers:{apikey:SUPABASE_KEY,Accept:'application/json'},signal});
  if (!response.ok) throw new Error('Databáze: HTTP '+response.status);
  const payload=await response.json();
  if(!Array.isArray(payload))throw new Error('Neplatná odpověď databáze.');
  const seen=new Set();
  return payload.filter(e=>{
    if(!e||!e.id||!e.title||!e.city)return false;
    const start=e.starts_at?new Date(e.starts_at).getTime():null;
    const end=e.ends_at?new Date(e.ends_at).getTime():start;
    if((start!=null&&!Number.isFinite(start))||(end!=null&&!Number.isFinite(end)))return false;
    const key=[String(e.title).trim().toLocaleLowerCase('cs-CZ'),String(e.city).trim().toLocaleLowerCase('cs-CZ'),start??''].join('|');
    if(seen.has(key))return false;
    seen.add(key);
    return true;
  });
}
export function distanceKm(a,b,c,d) {
  if ([a,b,c,d].some(x=>x==null||!Number.isFinite(Number(x)))) return null;
  const r=Math.PI/180, h=Math.sin((c-a)*r/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin((d-b)*r/2)**2;
  return 6371*2*Math.asin(Math.sqrt(Math.min(1,h)));
}
