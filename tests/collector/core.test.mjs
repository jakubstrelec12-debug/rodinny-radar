import test from 'node:test';
import assert from 'node:assert/strict';
import {stamp,dateRange,parseDDM,parseCity,parseCityFeed,parsePlanetarium,parseMuseum,parseMuseumDetail,robotRules,allowed,validate,canonical,text,family} from '../../supabase/functions/radar-collector/core.mjs';
import {collect} from '../../supabase/functions/radar-collector/runner.mjs';

const ddm=`<h1>Akce</h1><ul>
<li><p>Název</p><p>Dětský turnaj</p></li>
<li><p>Termín konání</p><p>23.12.2026 09:15 - 12:45</p></li>
<li><p>Místo konání</p><p>Růžová 10, Jindřichův Hradec</p></li>
<li><p>Věková skupina</p><p>10-16 let</p></li></ul>
<div><p>Účast na akci</p><p>0 Kč</p></div>`;
const city=`<article class="clanek_akce"><h2 class="nadpis_clanku">Pohádka pro děti</h2><table>
<tr><th>Místo konání:</th><td>ZUŠ, Jindřichův Hradec <a href="javascript:showmap('showx=49.146&showy=15.000');">Zobrazit na mapě</a></td></tr>
<tr><th>Datum konání:</th><td>17.1.2027 od 15:00</td></tr></table></article>`;
const url='https://www.ddmjh.cz/akce/123-detsky-turnaj';
test('Prague timestamps use winter/summer offsets and reject invalid dates',()=>{
 assert.equal(stamp('2027-01-17','15:00'),'2027-01-17T14:00:00.000Z');
 assert.equal(stamp('2027-07-17','15:00'),'2027-07-17T13:00:00.000Z');
 assert.throws(()=>stamp('2027-02-30','12:00'));
 assert.throws(()=>stamp('2027-03-28','02:30'));
 assert.throws(()=>stamp('2027-10-31','02:30'));
});
test('date ranges preserve midnight, all-day runs and exact end times',()=>{
 assert.equal(dateRange('30.11.2026 - 24.12.2026').ends_at,'2026-12-24T22:59:59.000Z');
 assert.equal(dateRange('1.1.2027 od 00:00').starts_at,'2026-12-31T23:00:00.000Z');
 assert.equal(dateRange('5.2.2027 17:30 - 7.2.2027 13:30').ends_at,'2027-02-07T12:30:00.000Z');
 assert.throws(()=>dateRange('2.1.2027 - 1.1.2027'));
 assert.throws(()=>dateRange('1.1.2027 10:00, 2.1.2027 10:00, 3.1.2027 10:00'));
});
test('DDM extracts factual price and age, not main page title or organisers prose',()=>{
 const [r]=parseDDM(ddm,url);assert.equal(r.title,'Dětský turnaj');assert.equal(r.price_czk,0);
 assert.equal(r.min_age,10);assert.equal(r.max_age,16);assert.equal(r.starts_at,'2026-12-23T08:15:00.000Z');
 assert.equal(r.image_url,null);assert.equal(r.environment,'indoor');
 assert.throws(()=>parseDDM(ddm.replace('Jindřichův Hradec','Praha'),url));
 assert.throws(()=>parseDDM(ddm.replace('10-16','30-99'),url));
});
test('DDM unknown price remains null, 99 is not a claimed child maximum',()=>{
 const [r]=parseDDM(ddm.replace('0 Kč','děti 100 Kč, dospělí 200 Kč').replace('10-16','2-99'),url);
 assert.equal(r.price_czk,null);assert.equal(r.max_age,null);
});
test('Municipal parser isolates event content from navigation and gets venue coordinates',()=>{
 const [r]=parseCity(city,'https://www.jh.cz/dre-cs/1-pohadka.html');
 assert.equal(r.venue,'ZUŠ, Jindřichův Hradec');assert.equal(r.latitude,49.146);
 assert.equal(r.starts_at,'2027-01-17T14:00:00.000Z');
 assert.deepEqual(parseCity(city.replace('Pohádka pro děti','Koncert rockové kapely'),'https://www.jh.cz/dre-cs/1-koncert.html'),[]);
 assert.throws(()=>parseCity('<html>Server error</html>','https://www.jh.cz/dre-cs/1.html'));
});
test('Explicit source cancellation is propagated',()=>{
 assert.equal(parseCity(city.replace('Pohádka pro děti','ZRUŠENO – Pohádka pro děti'),'https://www.jh.cz/dre-cs/1.html')[0].status,'cancelled');
});
test('Family targeting does not mistake an adult film title for a family programme',()=>{
 assert.equal(family('Něco jako rodina','Bláznivá rodina. Bláznivá komedie.'),false);
 assert.equal(family('Detektivní thriller'),false);
 assert.equal(family('Město dětem'),true);assert.equal(family('Rodinný ples'),true);
});
test('Municipal XML covers future events and preserves repeated occurrences',()=>{
 const entry=(id,name,dates)=>`<event><id>${id}</id><name>${name}</name><description><![CDATA[Program pro děti]]></description><places><place><object>Divadlo</object><city>Jindřichův Hradec</city><street>Náměstí 1</street></place></places><dates>${dates}</dates><details><url>https://www.jh.cz/dre-cs/${id}-pohadka.html</url></details></event>`;
 const xml='<events>'+entry('1','Pohádka','<date><start_date>2027-01-17</start_date><start_time>15:00</start_time></date><date><start_date>2027-01-24</start_date><start_time>16:00</start_time></date>')+entry('2','Výstava pohádek','<date><start_date>2026-03-28</start_date><end_date>2027-01-06</end_date></date>')+'</events>';
 const r=parseCityFeed(xml);assert.equal(r.rows.length,3);assert.equal(r.rejected.length,0);
 assert.equal(r.rows[0].starts_at,'2027-01-17T14:00:00.000Z');assert.notEqual(r.rows[0].source_url,r.rows[1].source_url);
 assert.equal(r.rows[2].practical.all_day,true);assert.equal(r.rows[2].ends_at,'2027-01-06T22:59:59.000Z');
 assert.throws(()=>parseCityFeed(xml.slice(0,-9)));
});
test('Planetarium identifies year/month and multiple showtimes without scraping photos',()=>{
 const html=`<h1>Program</h1><p>PROSINEC 2026</p><table>
 <tr><td>Neděle 27. 12.</td><td>14:00</td><td>Tajemství mozku</td><td><a href="https://online.colosseum.eu/vkcjh/123">Vstupenka</a></td><td>Planetárium</td></tr>
 <tr><td colspan="5">Doporučený věk: 8+</td></tr>
 <tr><td>Neděle 27. 12.</td><td>16:00</td><td>Tajemství mozku</td><td></td><td>Planetárium</td></tr>
 </table><p>LEDEN 2027</p><table><tr><td>2. 1.</td><td>13:00</td><td>Pozorování Slunce</td><td></td><td>Hvězdárna</td></tr></table>`;
 const rows=parsePlanetarium(html);assert.equal(rows.length,3);assert.equal(rows[0].min_age,8);
 assert.notEqual(rows[0].source_url,rows[1].source_url);assert.equal(rows[2].starts_at,'2027-01-02T12:00:00.000Z');
 assert.equal(rows[0].practical.booking_url,'https://online.colosseum.eu/vkcjh/123');
});
test('Museum news is not an event; detail address takes precedence over category badge',()=>{
 const h=`Aktuální výstavy a akce<li class="card card--1"><a class="card__hdl" href="/news">Betlém nová publikace</a><span class="card__label--1">Novinka!</span></li>`;
 assert.deepEqual(parseMuseum(h),[]);
 const detail=`<h1>Výstava pohádek</h1><time datetime="2026-03-28 09:00:00"></time><time datetime="2027-01-06 16:00:00"></time><address class="loc loc--2">Štítného 124/I</address><section class="about">`;
 const [r]=parseMuseumDetail(detail,'https://mjh.cz/vystavy-a-akce/pohadky');
 assert.equal(r.venue,'Muzeum Jindřichohradecka, Štítného 124/I');assert.equal(r.ends_at,'2027-01-06T22:59:59.000Z');assert.equal(r.practical.all_day,true);
});
test('Robots unrelated bot groups do not block us; longest path and allow ties win',()=>{
 const robots=robotRules('Crawl-delay: 1\nUser-agent: BadBot\nDisallow: /\n\nUser-agent: *\nDisallow: /private/\nAllow: /private/public/\nDisallow: /*subakce=mapa\nAllow: /');
 assert.equal(allowed('https://www.jh.cz/redakce/index.php?subakce=events',robots.rules),true);
 assert.equal(allowed('https://www.jh.cz/private/test',robots.rules),false);
 assert.equal(allowed('https://www.jh.cz/private/public/page',robots.rules),true);
 assert.equal(allowed('https://www.jh.cz/index.php?subakce=mapa',robots.rules),false);
 const own=robotRules('User-agent: *\nAllow: /\nUser-agent: KamSDetmiBot\nDisallow: /');
 assert.equal(allowed('https://www.jh.cz/',own.rules),false);
});
test('HTML decoding and canonical aliases are stable',()=>{
 assert.equal(text('<b>Děti&nbsp;&amp; rodina</b> &#x1F31F;'),'Děti & rodina 🌟');
 assert.equal(canonical('/program-akci/123-abc','https://www.ddmjh.cz/akce'),'https://www.ddmjh.cz/akce/123-abc');
 assert.throws(()=>canonical('javascript:alert(1)','https://www.ddmjh.cz'));
});
test('Validation excludes expired events and refuses out-of-area coordinates',()=>{
 const [r]=parseDDM(ddm,url);
 assert.equal(validate(r,new Date('2027-01-01')),false);
 assert.throws(()=>validate({...r,latitude:40,longitude:15},new Date('2026-12-22')));
});
test('Collector traverses source -> validation -> publication and records success',async()=>{
 const calls=[];
 const db=async(path,method,body)=>{
  calls.push({path,body});if(path==='rpc/radar_collector_start')return 'run';
  if(path.startsWith('radar_event_origins')||path.startsWith('radar_events'))return [];
  if(path==='rpc/radar_collector_publish'){assert.equal(body.candidate.price_czk,0);return {action:'published'};}
 };
 const get=async u=>u===url?ddm:`Připravované akce <a href="${url}">Dětský turnaj</a>`;
 const r=await collect({id:'s',adapter:'ddm'},get,db,new Date('2026-12-22'));
 assert.equal(r.status,'success');assert.equal(r.published,1);
 assert.deepEqual(calls.at(-1).body.seen_urls,[url]);
});
test('Source failure is logged and never reported as a successful refresh',async()=>{
 const calls=[];const db=async(path,method,body)=>{calls.push({path,body});if(path==='rpc/radar_collector_start')return 'run';};
 const r=await collect({id:'s',adapter:'ddm'},async()=>{throw Error('HTTP 503');},db);
 assert.equal(r.status,'error');assert.equal(calls.some(c=>c.path==='rpc/radar_collector_publish'),false);
 assert.equal(calls.at(-1).body.result.status,'error');
});

const ddmEmptyIndex=`<h2>Připravované akce</h2>
<p>Počet nalezených akcí: <span id="filter-count">0</span></p>
<div id="filter-not-found" class="d-none"><p>Nebyla nalezena žádná akce.</p></div>`;
async function ddmRun(index,detail=async()=>{throw Error('HTTP 503');}){
 const calls=[];
 const db=async(path,method,body)=>{
  calls.push({path,body});
  if(path==='rpc/radar_collector_start')return 'run';
  if(path.startsWith('radar_event_origins'))return [];
 };
 const result=await collect({id:'s',adapter:'ddm'},
  async u=>u==='https://www.ddmjh.cz/akce'?index:detail(u),db,new Date('2026-12-26'));
 return {result,calls};
}
test('DDM empty holiday list has nested zero and no filterable cards',async()=>{
 const {result,calls}=await ddmRun(ddmEmptyIndex);
 assert.equal(result.status,'success');assert.equal(result.discovered,0);
 assert.deepEqual(result.errors,[]);
 assert.equal(calls.some(c=>c.path==='rpc/radar_collector_publish'),false);
});
test('DDM zero counter does not hide a changed event link template',async()=>{
 const {result}=await ddmRun(ddmEmptyIndex+'<div data-filter-item><a href="/new-path">Event</a></div>');
 assert.equal(result.status,'error');
});
test('DDM incomplete list or nonzero count does not look like a verified empty list',async()=>{
 for(const index of [ddmEmptyIndex.replace('filter-not-found','other'),ddmEmptyIndex.replace('>0<','>2<')]){
  assert.equal((await ddmRun(index)).result.status,'error');
 }
});
test('DDM failing detail stays an error even with the initial zero counter',async()=>{
 const {result}=await ddmRun(ddmEmptyIndex+'<div data-filter-item><a href="'+url+'">Event</a></div>');
 assert.equal(result.status,'error');assert.equal(result.discovered,1);
 assert.equal(result.errors[0].url,url);
});
