// Pure parsers shared by the scheduled Edge Function and Node regression tests.
// Only factual fields are extracted. Posters, photos and editorial prose are not copied.
export const SOURCES = {
  ddm: {name:'DDM Jindřichův Hradec', url:'https://www.ddmjh.cz/akce', host:'www.ddmjh.cz'},
  city: {name:'Kalendář města Jindřichův Hradec', url:'https://www.jh.cz/redakce/index.php?lanG=cs&subakce=events', host:'www.jh.cz'},
  museum: {name:'Muzeum Jindřichohradecka', url:'https://mjh.cz/vystavy-a-akce', host:'mjh.cz'},
  planetarium: {name:'Hvězdárna a planetárium Františka Nušla', url:'https://www.planetariumjh.cz/program.html', host:'www.planetariumjh.cz'},
};
const ENTITIES={nbsp:' ',amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",ndash:'–',mdash:'—',hellip:'…',aacute:'á',eacute:'é',iacute:'í',oacute:'ó',uacute:'ú',yacute:'ý',Aacute:'Á',Eacute:'É',Iacute:'Í',Oacute:'Ó',Uacute:'Ú',Yacute:'Ý'};
export function text(s='') {
  return String(s).replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ')
    .replace(/<[^>]*>/g,' ').replace(/&(#x[\da-f]+|#\d+|\w+);/gi,(m,k)=>{
      if(k[0]==='#'){const n=k[1].toLowerCase()==='x'?parseInt(k.slice(2),16):Number(k.slice(1));return n>0&&n<=0x10ffff?String.fromCodePoint(n):' ';}
      return ENTITIES[k]??m;
    }).replace(/\s+/gu,' ').trim();
}
export const normal = s => text(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export function canonical(raw,base) {
  const u=new URL(raw,base);
  if(u.protocol!=='https:'||u.username||u.password||u.port)throw Error('Unsafe source URL');
  if(u.hostname==='www.ddmjh.cz')u.pathname=u.pathname.replace('/program-akci/','/akce/');
  u.hash='';return u.href;
}
export function hrefs(html,base,pattern) {
  const out=[];
  for(const m of html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)){
    try {const url=canonical(text(m[1]),base);if(pattern.test(url))out.push({url,title:text(m[2])});}catch{}
  }
  return [...new Map(out.map(x=>[x.url,x])).values()];
}
const tags=(html,tag)=>[...html.matchAll(new RegExp('<'+tag+'\\b[^>]*>([\\s\\S]*?)<\\/'+tag+'>','gi'))].map(m=>m[1]);
const cls=(html,tag,name)=>html.match(new RegExp('<'+tag+'\\b[^>]*class=["\'][^"\']*\\b'+name+'\\b[^"\']*["\'][^>]*>([\\s\\S]*?)<\\/'+tag+'>','i'))?.[1]??'';
export function labelFields(html) {
  const fields={};
  for(const tr of tags(html,'tr')){const th=tags(tr,'th')[0],td=tags(tr,'td')[0];if(th&&td)fields[normal(th).replace(/:$/,'')]=td;}
  for(const li of tags(html,'li')){const ps=tags(li,'p');if(ps.length===2)fields[normal(ps[0])]=ps[1];}
  const paragraphs=tags(html,'p');
  for(let i=0;i<paragraphs.length-1;i++)if(['ucast na akci','cena'].includes(normal(paragraphs[i])))fields[normal(paragraphs[i])]=paragraphs[i+1];
  return fields;
}
const prague=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Prague',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
export function stamp(day,clock='00:00:00') {
  const target=day+' '+(clock.length===5?clock+':00':clock);
  const wall=Date.parse(target.replace(' ','T')+'Z');
  if(!Number.isFinite(wall)||new Date(wall).toISOString().slice(0,19).replace('T',' ')!==target)throw Error('Invalid calendar date');
  const candidates=[1,2].map(h=>wall-h*3600000).filter(t=>prague.format(new Date(t))===target);
  if(candidates.length!==1)throw Error('Nonexistent or ambiguous Prague time');
  return new Date(candidates[0]).toISOString();
}
function czechDay(s) {
  const m=s.match(/^(\d{1,2})\.\s*(\d{1,2})\.\s*(20\d{2})$/);if(!m)throw Error('Missing date');
  return m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
}
export function dateRange(raw) {
  const s=text(raw).replace(/\s*\.\s*/g,'.');
  const ds=[...s.matchAll(/\b\d{1,2}\.\d{1,2}\.20\d{2}\b/g)];
  if(!ds.length||ds.length>2)throw Error('Unsupported or recurring date range');
  const clocks=[...s.matchAll(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g)].map(m=>m[1].padStart(2,'0')+':'+m[2]);
  if(clocks.length>2)throw Error('Multiple event times need review');
  const startDay=czechDay(ds[0][0]),endDay=czechDay(ds.at(-1)[0]);
  const allDay=!clocks.length;
  const start=stamp(startDay,clocks[0]??'00:00:00');
  const end=clocks[1]?stamp(endDay,clocks[1]):(allDay||ds.length===2?stamp(endDay,'23:59:59'):null);
  if(end&&end<start)throw Error('End before start');
  return {starts_at:start,ends_at:end,all_day:allDay};
}
export function family(title,extra='') {
  return /\b(deti|detem|dets\w*|rodinn\w*|pohad\w*|loutk\w*|betlem\w*|brusleni|karneval\w*|maskarn\w*|pravek\w*|tvoreni|tvoriv\w*|stromeck\w*|jinohrat\w*|zviratk\w*|adventni dny)\b/.test(normal(title+' '+extra));
}
function cancelled(s) {return /\b(zrusen[aoey]?|zruseno|akce se nekona|eventcancelled)\b/.test(normal(s));}
function category(title) {
  const n=normal(title);return /turnaj|sport|brusl/.test(n)?'Sport':/tvor|dilna|stromeck/.test(n)?'Tvoření':/zvir|prirod|slunce|hvezd|planet|vesmir/.test(n)?'Příroda':'Kultura';
}
function baseRow(title,url,venue,source) {
  if(!title||title.length>250||!venue)throw Error('Missing title or venue');
  return {source_url:url,title,description:'Program pořadatele '+source.name+'. Aktuální podrobnosti a podmínky účasti najdete na původním webu.',
    city:'Jindřichův Hradec',venue,kind:'event',category:category(title),
    latitude:null,longitude:null,min_age:null,max_age:null,price_czk:null,environment:null,image_url:null,status:'published',practical:{}};
}
export function parseDDM(html,url) {
  const f=labelFields(html),title=text(f.nazev);
  const venue=text(f['misto konani']);
  if(!/Jindřichův Hradec|J\.\s?Hradec/i.test(venue))throw Error('DDM location outside supported city needs review');
  const row=baseRow(title,url,venue,SOURCES.ddm),dt=dateRange(f['termin konani']);
  Object.assign(row,{starts_at:dt.starts_at,ends_at:dt.ends_at});
  row.practical.all_day=dt.all_day;
  const ages=text(f['vekova skupina']).match(/^(\d+)\s*[-–]\s*(\d+)\s*let/);
  if(ages){if(Number(ages[1])>18)throw Error('Adult-only programme');row.min_age=Number(ages[1]);row.max_age=Number(ages[2])<=18?Number(ages[2]):null;}
  const cost=text(f['ucast na akci']||f.cena||'').match(/^(\d+(?:[,.]\d+)?)\s*Kč$/i);if(cost)row.price_czk=Number(cost[1].replace(',','.'));
  if(/Růžová\s+10/.test(venue))row.environment='indoor';
  if(cancelled(title+' '+text(f.stav)))row.status='cancelled';
  return [row];
}
export function parseCity(html,url) {
  const article=cls(html,'article','clanek_akce');if(!article)throw Error('Municipal event template not found');
  const title=text(cls(article,'h2','nadpis_clanku')),f=labelFields(article);
  if(!family(title,text(f.anotace||''))&&!cancelled(title))return [];
  const venueHtml=f['misto konani']||'',venue=text(venueHtml).replace(/,?\s*Zobrazit na mapě.*$/,'').trim();
  if(!/Jindřichův Hradec/.test(venue))throw Error('Municipal location outside supported city needs review');
  const row=baseRow(title,url,venue,SOURCES.city),dt=dateRange(f['datum konani']);
  Object.assign(row,{starts_at:dt.starts_at,ends_at:dt.ends_at});row.practical.all_day=dt.all_day;
  const coord=venueHtml.match(/showx=([\d.]+)&(?:amp;)?showy=([\d.]+)/);
  if(coord){row.latitude=Number(coord[1]);row.longitude=Number(coord[2]);}
  if(cancelled(title+' '+text(f.anotace)))row.status='cancelled';
  return [row];
}
export function parseCityFeed(xml) {
  if(!/<events\b/.test(xml)||!/<\/events>/.test(xml))throw Error('Municipal XML feed incomplete');
  const entries=tags(xml,'event');if(!entries.length)throw Error('Municipal XML event template changed');
  const rows=[],rejected=[];
  const value=(s,name)=>text((tags(s,name)[0]||'').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1'));
  for(const entry of entries){
    const title=value(entry,'name'),url=value(tags(entry,'details')[0]||'','url');
    if(!family(title,value(entry,'description')))continue;
    try{
      const places=tags(tags(entry,'places')[0]||'','place');if(places.length!==1)throw Error('Multiple or missing venues');
      if(value(places[0],'city')!=='Jindřichův Hradec')throw Error('Municipal locality outside configured city');
      const venue=[value(places[0],'object'),value(places[0],'street')].filter(Boolean).join(', ');
      const dates=tags(tags(entry,'dates')[0]||'','date');if(!dates.length)throw Error('Missing municipal dates');
      for(const date of dates){
        const day=value(date,'start_date'),endDay=value(date,'end_date'),clock=value(date,'start_time'),endClock=value(date,'end_time');
        if(!day||!/^https:\/\/www\.jh\.cz\/dre-cs\/\d+-/.test(url))throw Error('Missing municipal identity');
        const row=baseRow(title,url,venue,SOURCES.city);
        row.starts_at=stamp(day,clock||'00:00:00');
        row.ends_at=endClock?stamp(endDay||day,endClock):(!clock||endDay&&endDay!==day?stamp(endDay||day,'23:59:59'):null);
        row.practical.all_day=!clock;
        if(endDay&&endDay!==day)row.practical.opening_hours_note='Termín označuje období akce. Denní a sváteční provoz ověřte u pořadatele.';
        if(dates.length>1)row.source_url+='#radar-'+day+'-'+(clock||'0000').replace(':','');
        if(cancelled(title))row.status='cancelled';
        rows.push(row);
      }
    }catch(e){rejected.push({url,error:String(e)});}
  }
  return {rows,rejected,discovered:entries.length};
}
export function parseMuseum(html) {
  if(!html.includes('Aktuální výstavy a akce'))throw Error('Museum event template not found');
  const rows=[];
  for(const card of html.split(/<li\b[^>]*class=["']card card--/i).slice(1)){
    const body=card.split('</li>')[0];
    const a=body.match(/<a\b[^>]*class=["']card__hdl["'][^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);if(!a)continue;
    const title=text(a[2]);if(!family(title)||!/card__label--\d+["'][^>]*>\s*(Výstava|Akce)/i.test(body))continue;
    const dates=[...new Set([...body.matchAll(/<time\b[^>]*datetime=["'](\d{4}-\d{2}-\d{2})(?:\s+(\d{2}:\d{2}):\d{2})?["']/g)].map(m=>m[1]+' '+(m[2]||'00:00')))];
    if(!dates.length||dates.length>2)throw Error('Museum dates changed');
    // Exhibition limits indicate its run, not daily opening hours.
    const start=dates[0].slice(0,10),end=dates.at(-1).slice(0,10);
    let venue=text(body.match(/card__labelObject--\d+["'][^>]*>([\s\S]*?)<\/span>\s*<\/span>/i)?.[1]||'').replace(/^V objektu\s*/,'');
    if(!venue)throw Error('Museum venue missing');
    const row=baseRow(title,canonical(a[1],SOURCES.museum.url),venue,SOURCES.museum);
    row.starts_at=stamp(start);row.ends_at=stamp(end,'23:59:59');row.environment='indoor';
    row.practical={all_day:true,opening_hours_note:'Termín označuje období výstavy. Denní a sváteční otevírací dobu ověřte u muzea.'};
    if(cancelled(title))row.status='cancelled';
    rows.push(row);
  }
  return rows;
}
export function parseMuseumDetail(html,url) {
  const section=html.slice(html.indexOf('<h1')).split('<section class="about"')[0];
  const title=text(tags(section,'h1')[0]);if(!family(title))return [];
  const address=text(cls(section,'address','loc'));if(!address)throw Error('Museum address missing');
  const times=[...section.matchAll(/<time\b[^>]*datetime=["'](\d{4}-\d{2}-\d{2})\s+\d{2}:\d{2}:\d{2}["']/g)].map(m=>m[1]);
  if(!times.length||times.length>2)throw Error('Museum date template changed');
  const row=baseRow(title,url,'Muzeum Jindřichohradecka, '+address,SOURCES.museum);
  row.starts_at=stamp(times[0]);row.ends_at=stamp(times.at(-1),'23:59:59');row.environment='indoor';
  row.practical={all_day:true,opening_hours_note:'Termín označuje období výstavy. Denní a sváteční otevírací dobu ověřte u muzea.'};
  if(cancelled(title))row.status='cancelled';return [row];
}
const MONTHS=['leden','unor','brezen','duben','kveten','cerven','cervenec','srpen','zari','rijen','listopad','prosinec'];
export function parsePlanetarium(html) {
  if(!/Program/.test(html)||!/<table\b/i.test(html))throw Error('Planetarium programme template missing');
  const rows=[];
  for(const table of html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)){
    const before=normal(html.slice(0,table.index));
    const headings=[...before.matchAll(/\b(leden|unor|brezen|duben|kveten|cervenec|cerven|srpen|zari|rijen|listopad|prosinec)\s+(20\d{2})\b/g)];
    if(!headings.length)continue;
    const heading=headings.at(-1),month=MONTHS.indexOf(heading[1])+1,year=Number(heading[2]);
    const trs=tags(table[1],'tr');
    for(let i=0;i<trs.length;i++){
      const cells=tags(trs[i],'td');if(cells.length!==5)continue;
      const d=text(cells[0]).match(/\b(\d{1,2})\.\s*(\d{1,2})\./),time=text(cells[1]);
      if(!d||Number(d[2])!==month||!/^\d{1,2}:\d{2}$/.test(time))continue;
      const title=text(cells[2]);if(!title)continue;
      const row=baseRow(title,SOURCES.planetarium.url,'Hvězdárna a planetárium Františka Nušla',SOURCES.planetarium);
      const day=year+'-'+String(month).padStart(2,'0')+'-'+d[1].padStart(2,'0');
      row.starts_at=stamp(day,time.padStart(5,'0'));row.ends_at=null;row.environment='indoor';
      row.source_url+='#radar-'+day+'-'+time.replace(':','');
      const more=text(trs[i+1]||''),age=more.match(/Doporučený věk:\s*(\d+)\s*\+/i);
      if(age){if(Number(age[1])>18)continue;row.min_age=Number(age[1]);}
      const tickets=hrefs(cells[3],SOURCES.planetarium.url,/^https:\/\/online\.colosseum\.eu\//);
      if(tickets.length)row.practical.booking_url=tickets.at(-1).url;
      row.practical.visit_note=/pozorov/i.test(title)?'Pozorování závisí na počasí. Před návštěvou ověřte aktuální program.':'Před návštěvou ověřte aktuální program a vstupenky.';
      if(/pozorov/i.test(title))row.environment='both';
      if(cancelled(title))row.status='cancelled';
      rows.push(row);
    }
  }
  if(!rows.length)throw Error('No dated programme rows found');
  return rows;
}
export function validate(row,now=new Date()) {
  if(!row.title||!row.city||!row.venue||!row.source_url||!row.starts_at)throw Error('Incomplete candidate');
  if(!Object.values(SOURCES).some(s=>s.host===new URL(row.source_url).hostname))throw Error('Unapproved source host');
  if(!Number.isFinite(Date.parse(row.starts_at))||(row.ends_at&&!Number.isFinite(Date.parse(row.ends_at))))throw Error('Invalid timestamp');
  const end=Date.parse(row.ends_at||row.starts_at);
  if(end<Date.parse(row.starts_at))throw Error('Inverted dates');
  if(Date.parse(row.starts_at)>now.getTime()+550*86400000)throw Error('Date beyond publication horizon');
  if(row.latitude!=null&&(row.latitude<48.4||row.latitude>51.1||row.longitude<12||row.longitude>19))throw Error('Coordinates outside Czech Republic');
  if(row.min_age!=null&&(row.min_age<0||row.min_age>18))throw Error('Invalid minimum age');
  if(row.max_age!=null&&(row.max_age<0||row.max_age>18||(row.min_age!=null&&row.max_age<row.min_age)))throw Error('Invalid maximum age');
  if(row.price_czk!=null&&(!Number.isFinite(row.price_czk)||row.price_czk<0))throw Error('Invalid price');
  return end>=now.getTime()-86400000;
}
// Standards-based longest matching path rule, scoped to this bot or '*'.
export function robotRules(body,agent='KamSDetmiBot') {
  const groups=[];let current=null;let directives=false;let globalDelay=0;
  for(let line of body.split(/\r?\n/)){
    line=line.replace(/#.*$/,'').trim();if(!line)continue;
    const m=line.match(/^([\w-]+)\s*:\s*(.*)$/);if(!m)continue;
    const key=m[1].toLowerCase(),value=m[2].trim();
    if(key==='user-agent'){
      if(!current||directives){current={agents:[],rules:[],delay:0};groups.push(current);directives=false;}
      current.agents.push(value.toLowerCase());
    }else if(key==='crawl-delay'){
      const n=Number(value);if(!Number.isFinite(n))continue;
      if(current){current.delay=n;directives=true;}else globalDelay=n;
    }else if(current&&(key==='allow'||key==='disallow')){directives=true;if(value)current.rules.push({allow:key==='allow',path:value});}
  }
  let selected=groups.filter(g=>g.agents.some(a=>a!=='*'&&agent.toLowerCase().includes(a)));
  if(!selected.length)selected=groups.filter(g=>g.agents.includes('*'));
  return {rules:selected.flatMap(g=>g.rules),delay:Math.max(1.5,globalDelay,...selected.map(g=>g.delay))};
}
export function allowed(url,rules) {
  const u=new URL(url),path=u.pathname+u.search;
  const hits=rules.filter(r=>{
    const pattern=r.path.replace(/[.+?^{}()|[\]\\]/g,'\\$&').replace(/\*/g,'.*');
    return new RegExp('^'+pattern).test(path);
  }).sort((a,b)=>b.path.replace(/[\*$]/g,'').length-a.path.replace(/[\*$]/g,'').length||Number(b.allow)-Number(a.allow));
  return !hits.length||hits[0].allow;
}
