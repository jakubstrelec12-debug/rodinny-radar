import {SOURCES,hrefs,parseDDM,parseCityFeed,parseMuseum,parseMuseumDetail,parsePlanetarium,validate,text} from './core.mjs';

export async function collect(source,get,db,now=new Date()) {
 const run=await db('rpc/radar_collector_start','POST',{source:source.id});
 if(!run)return {source:source.adapter,status:'already_running'};
 const result={source:source.adapter,status:'success',discovered:0,published:0,updated:0,skipped:0,errors:[]};
 const seen=new Set();let candidates=[];
 const config=SOURCES[source.adapter];
 const reject=(url,e)=>{result.errors.push({url,error:String(e).slice(0,250)});};
 try{
  const index=await get(source.adapter==='city'?'https://www.jh.cz/xmlevents':config.url);
  if(source.adapter==='planetarium'){
   candidates=parsePlanetarium(index);result.discovered=candidates.length;
  }else if(source.adapter==='city'){
   const feed=parseCityFeed(index);candidates=feed.rows;result.discovered=feed.discovered;
   for(const e of feed.rejected)reject(e.url,e.error);
  }else if(source.adapter==='museum'){
   let listings=parseMuseum(index);
   const pageNumbers=[...index.matchAll(/href=["']\?page=(\d+)["']/g)].map(m=>Number(m[1]));
   const last=Math.max(0,...pageNumbers);
   if(last>15)throw Error('Museum pagination exceeded configured bound');
   result.discovered=(index.match(/class=["']card card--/g)||[]).length;
   for(let page=1;page<=last;page++){
    const url=config.url+'?page='+page;
    try {const html=await get(url);listings.push(...parseMuseum(html));result.discovered+=(html.match(/class=["']card card--/g)||[]).length;}catch(e){reject(url,e);}
   }
   listings=[...new Map(listings.map(l=>[l.source_url,l])).values()];
   for(const item of listings){
    if(Date.parse(item.ends_at)<now.getTime()-86400000){result.skipped++;continue;}
    try {candidates.push(...parseMuseumDetail(await get(item.source_url),item.source_url));}catch(e){reject(item.source_url,e);}
   }
  }else {
   let links=[];
   if(source.adapter==='ddm'){
    if(!index.includes('Připravované akce'))throw Error('DDM listing template changed');
    links=hrefs(index,config.url,/^https:\/\/www\.ddmjh\.cz\/akce\/\d+-/);
    const pages=hrefs(index,config.url,/^https:\/\/www\.ddmjh\.cz\/akce\?page=\d+$/).slice(0,5);
    for(const page of pages)links.push(...hrefs(await get(page.url),config.url,/^https:\/\/www\.ddmjh\.cz\/akce\/\d+-/));
   }
   links=[...new Map(links.map(l=>[l.url,l])).values()];result.discovered=links.length;
   const origins=await db('radar_event_origins?source_id=eq.'+source.id+'&select=source_url,last_seen_at');
   const known=new Map(origins.map(o=>[o.source_url,o.last_seen_at]));
   links.sort((a,b)=>(known.get(a.url)||'').localeCompare(known.get(b.url)||''));
   if(links.length>32){reject(config.url,'More than 32 details: remaining entries deferred to next run');links=links.slice(0,32);}
   for(const item of links){
    try {
     const html=await get(item.url);
     const parsed=parseDDM(html,item.url);
     if(!parsed.length)result.skipped++;
     candidates.push(...parsed);
    }catch(e){reject(item.url,e);}
   }
  }
  const valid=[];
  for(const candidate of candidates){
   try {if(validate(candidate,now)){valid.push(candidate);seen.add(candidate.source_url);}else result.skipped++;}catch(e){reject(candidate.source_url,e);}
  }
  const unique=[...new Map(valid.map(c=>[c.source_url,c])).values()];
  // DDM's initial counter is zero even when cards exist. Accept an empty list
  // only with the known empty-state template and no filterable event cards.
  const ddmEmpty=source.adapter==='ddm'&&
   /id=["']filter-count["']/i.test(index)&&/id=["']filter-not-found["']/i.test(index)&&
   /Počet nalezených akcí:\s*0\b/.test(text(index))&&
   !/<[^>]*\sdata-filter-item(?:\s|=|>)/i.test(index);
  if(!result.discovered&&!unique.length&&!ddmEmpty)reject(config.url,'No source records found; check changed template');
  for(const candidate of unique){
   try {
    const saved=await db('rpc/radar_collector_publish','POST',{source:source.id,candidate});
    if(saved.action==='published')result.published++;
    else if(saved.action==='updated')result.updated++;
    else result.skipped++;
   }catch(e){reject(candidate.source_url,e);}
  }
  if(result.errors.length)result.status=unique.length?'partial':'error';
 }catch(e){reject(config.url,e);result.status='error';}
 await db('rpc/radar_collector_finish','POST',{run,result,seen_urls:[...seen]});
 return result;
}
