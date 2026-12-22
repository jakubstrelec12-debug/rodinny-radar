import {SOURCES,robotRules,allowed} from './core.mjs';
import {collect} from './runner.mjs';

const base=Deno.env.get('SUPABASE_URL')!;
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const headers={apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'};
async function db(path:string,method='GET',body?:unknown){
 const r=await fetch(base+'/rest/v1/'+path,{method,headers:{...headers,Prefer:'return=representation'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw Error('Database HTTP '+r.status+': '+(await r.text()).slice(0,200));
 return r.status===204?null:await r.json();
}
const sleep=(n:number)=>new Promise(resolve=>setTimeout(resolve,n));
function sourceReader(sourceKey:string) {
 const source=SOURCES[sourceKey];let rules=null;let last=0;
 async function request(url:string,robots=false,redirects=0){
  const u=new URL(url);
  if(u.protocol!=='https:'||u.hostname!==source.host||u.port||u.username||u.password)throw Error('Source host not allowed');
  if(!robots&&rules&&!allowed(url,rules.rules))throw Error('Blocked by robots.txt');
  const pause=Math.max(0,last+(rules?.delay??1.5)*1000-Date.now());if(pause)await sleep(pause);
  last=Date.now();
  const requestHeaders={'User-Agent':'KamSDetmiBot/1.0 (+https://jakubstrelec12-debug.github.io/rodinny-radar/support/)','Accept':'text/html,text/plain;q=0.9'};
  let r=await fetch(url,{headers:requestHeaders,redirect:'manual',signal:AbortSignal.timeout(15000)});
  if(r.status===429||r.status===503){
   const retry=r.headers.get('retry-after'),seconds=retry?Number(retry):5;
   if(!Number.isFinite(seconds)||seconds>20)throw Error('Source rate limited; retry on next scheduled run');
   await r.body?.cancel();await sleep(Math.max(5,seconds)*1000);last=Date.now();
   r=await fetch(url,{headers:requestHeaders,redirect:'manual',signal:AbortSignal.timeout(15000)});
  }
  if(robots&&r.status===404){await r.body?.cancel();return '';}
  if([301,302,303,307,308].includes(r.status)){
   const location=r.headers.get('location');await r.body?.cancel();
   if(!location||redirects>=3)throw Error('Source redirect limit');
   const next=new URL(location,url);
   if(next.protocol!=='https:'||next.hostname!==source.host||next.port||next.username||next.password)throw Error('Redirect outside approved source host');
   return await request(next.href,robots,redirects+1);
  }
  if(!r.ok){await r.body?.cancel();throw Error('Source HTTP '+r.status+' '+u.pathname);}
  const contentType=r.headers.get('content-type')||'';
  if(!/text\/(?:html|plain|xml)|application\/xml/.test(contentType))throw Error('Unexpected source content type');
  const reader=r.body!.getReader();let size=0;const chunks=[];
  while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>2000000){await reader.cancel();throw Error('Source response too large');}chunks.push(value);}
  const data=new Uint8Array(size);let offset=0;for(const c of chunks){data.set(c,offset);offset+=c.length;}
  return new TextDecoder().decode(data);
 }
 return async(url:string)=>{
  if(!rules){rules=robotRules(await request('https://'+source.host+'/robots.txt',true));if(rules.delay>10)throw Error('Source crawl delay exceeds scheduled run budget');}
  return await request(url);
 };
}

async function health(){
 const sources=await db('radar_sources?enabled=eq.true&adapter=not.is.null&select=name,adapter,last_attempt_at,last_checked_at,last_status,consecutive_failures');
 const now=Date.now();
 const results=sources.map(s=>({source:s.name,adapter:s.adapter,last_success:s.last_checked_at,last_status:s.last_status,
  healthy:!!s.last_checked_at&&now-Date.parse(s.last_checked_at)<8*3600000&&s.consecutive_failures<3}));
 const ok=results.length>=4&&results.every(s=>s.healthy);
 return Response.json({healthy:ok,checked_at:new Date().toISOString(),sources:results},{status:ok?200:503,headers:{'Cache-Control':'no-store'}});
}

Deno.serve(async req=>{
 try{
  if(req.method==='GET'&&new URL(req.url).searchParams.get('health')==='1')return await health();
  if(req.method!=='POST')return new Response('Method not allowed',{status:405});
  const token=req.headers.get('x-radar-secret')||'';
  if(!/^[a-f0-9]{64}$/.test(token))return new Response('Unauthorized',{status:401});
  if(await db('rpc/radar_check_collector_secret','POST',{candidate:token})!==true)return new Response('Unauthorized',{status:401});
  const body=await req.json().catch(()=>({}));
  const sourceKeys=body.source?[body.source]:Object.keys(SOURCES);
  if(sourceKeys.some(k=>!Object.hasOwn(SOURCES,k)))return new Response('Unknown source',{status:400});
  const reports=await Promise.all(sourceKeys.map(async k=>{
   const [source]=await db('radar_sources?enabled=eq.true&adapter=eq.'+k+'&select=id,adapter');
   if(!source)return {source:k,status:'disabled'};
   return await collect(source,sourceReader(k),db);
  }));
  return Response.json({reports},{status:reports.some(r=>r.status==='error')?502:200});
 }catch(e){console.error('collector failure',String(e));return Response.json({error:'Collector failed; inspect server logs'},{status:500});}
});
