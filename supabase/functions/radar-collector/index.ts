// Read-only source monitoring. New discoveries stay in draft until reviewed.
const base=Deno.env.get('SUPABASE_URL')!;
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
async function db(path:string,method='GET',body?:unknown){
 const r=await fetch(base+'/rest/v1/'+path,{method,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'return=representation'},body:body===undefined?undefined:JSON.stringify(body)});
 if(!r.ok)throw Error('Database HTTP '+r.status); return r.json();
}
function clean(s:string){return s.replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim()}
async function get(url:string){
 const r=await fetch(url,{headers:{'User-Agent':'RodinnyRadar/0.2 (public event link monitor)'},redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error('Source HTTP '+r.status); return (await r.text()).slice(0,2000000);
}
Deno.serve(async req=>{
 if(req.method!=='POST')return new Response('Method not allowed',{status:405});
 const token=req.headers.get('x-radar-secret')||'';
 if(!/^[a-f0-9]{64}$/.test(token))return new Response('Unauthorized',{status:401});
 const auth=await fetch(base+'/rest/v1/rpc/radar_check_collector_secret',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({candidate:token})});
 if(!auth.ok||await auth.json()!==true)return new Response('Unauthorized',{status:401});
 try{
 const sources=await db('radar_sources?enabled=eq.true&select=id,url');
 const report=[];
 for(const source of sources){
 if(source.url!=='https://www.ddmjh.cz/akce')continue;
 try{
 const robots=await get('https://www.ddmjh.cz/robots.txt');
 // Conservative: do not crawl if rules contain any disallow or crawl delay until manually reviewed.
 const groups=robots.split(/\r?\n\s*\r?\n/); const applicable=groups.filter(g=>!/^\s*user-agent:/im.test(g)||/^\s*user-agent:\s*(\*|RodinnyRadar)\s*$/im.test(g)); if(applicable.some(g=>/^\s*disallow\s*:\s*\S/im.test(g)))throw Error('Applicable robots restrictions require review'); const delay=Math.max(1,...applicable.flatMap(g=>[...g.matchAll(/^\s*crawl-delay\s*:\s*(\d+(?:\.\d+)?)/gim)].map(m=>Number(m[1])))); if(delay>5)throw Error('Crawl delay requires review'); await new Promise(r=>setTimeout(r,delay*1000));
 const html=await get(source.url);
 const links=[...new Set([...html.matchAll(/href=["']((?:https:\/\/www\.ddmjh\.cz)?\/(?:akce|program-akci)\/\d+-[a-z0-9-]+)["']/gi)].map(m=>new URL(m[1],source.url).href))].slice(0,25);
 let inserted=0;
 for(const url of links){
 const canonical=url.replace('/program-akci/','/akce/');
 const existing=await db('radar_events?or=(source_url.eq.'+encodeURIComponent(url)+',source_url.eq.'+encodeURIComponent(canonical)+',source_url.eq.'+encodeURIComponent(url.replace('/akce/','/program-akci/'))+')&select=id&limit=1');
 if(existing.length)continue;
 try{
 await new Promise(r=>setTimeout(r,delay*1000)); const detail=await get(url);
 const title=clean(detail.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]||'');
 const plain=clean(detail);
 const date=plain.match(/\b(\d{1,2})\.(\d{1,2})\.(20\d{2})\s+(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})/);
 if(!title||title.length>250||!date||!plain.includes('Růžová 10'))continue;
 const [,day,month,year,h,m,eh,em]=date;
 // Date/time in Czech local timezone; leave dates unset if not independently verified.
 await db('radar_events','POST',{source_id:source.id,source_url:url,title,city:'Jindřichův Hradec',venue:'Růžová 10 (ověřit)',description:'Automaticky nalezený kandidát: '+day+'.'+month+'.'+year+' '+h+':'+m+'–'+eh+':'+em,kind:'event',status:'draft'});
 inserted++;
 }catch(e){console.warn('detail skipped',String(e))}
 }
 await db('radar_sources?id=eq.'+source.id,'PATCH',{last_checked_at:new Date().toISOString()});
 report.push({source:source.url,links:links.length,inserted});
 }catch(e){report.push({source:source.url,error:String(e)})}
 }
 return Response.json({report});
 }catch(e){return Response.json({error:String(e)},{status:500})}
});