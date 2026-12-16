import {loadEvents,eventDistance,matchesAge,PILOT_CENTER} from '../mobile/data.js';
import {artwork} from './art.js?v=05';
const $=id=>document.getElementById(id);
const read=(k,fallback)=>{try{return JSON.parse(localStorage.getItem('radar.pilot.'+k))??fallback}catch{return fallback}};
const write=(k,v)=>{try{localStorage.setItem('radar.pilot.'+k,JSON.stringify(v))}catch{}};
const dk=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Prague',year:'numeric',month:'2-digit',day:'2-digit'});
const dd=new Intl.DateTimeFormat('cs-CZ',{timeZone:'Europe/Prague',weekday:'short',day:'numeric',month:'numeric'});
const tt=new Intl.DateTimeFormat('cs-CZ',{timeZone:'Europe/Prague',hour:'2-digit',minute:'2-digit'});
let focusId=null;
let events=[], center=PILOT_CENTER, period='all', onlySaved=false, busy=false, error=false, posRequest=0;
const saved=new Set(read('saved',[]));
[$('age1').value,$('age2').value]=read('ages',['','']);
$('radius').value=read('radius','30');
function el(tag,text,cls){
 const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;
}
function link(text,target){
 try{const u=new URL(target);if(u.protocol!=='https:')return null;const a=el('a',text);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';return a}catch{return null}
}
function readableDate(event){
 if(!event.starts_at)return 'Bez termínu';
 const start=new Date(event.starts_at), end=event.ends_at?new Date(event.ends_at):null;
 if(end&&dk.format(start)!==dk.format(end))return dd.format(start)+' až '+dd.format(end);
 return dd.format(start)+(tt.format(start)==='0:00'||tt.format(start)==='00:00'?'':' · '+tt.format(start)+(end?'–'+tt.format(end):''));
}
function windowDays(){
 const today=dk.format(new Date());if(period==='all')return [today,'9999-12-31'];
 if(period==='today')return [today,today];
 const d=new Date(today+'T12:00:00Z'), plus=(date,n)=>new Date(date.getTime()+n*86400000).toISOString().slice(0,10);
 if(period==='7')return [today,plus(d,6)];
 const wd=d.getUTCDay();
 return wd===0?[today,today]:[plus(d,6-wd),plus(d,7-wd)];
}
function makeFeature(items){
 const out=$('featured');
 const now=Date.now(), horizon=now+7*86400000;
 const eligible=e=>e.starts_at&&new Date(e.starts_at)>=now&&new Date(e.starts_at)<=horizon;
 const event=(!onlySaved&&period==='all')&&(items.find(e=>e.title==='Za zvířátky do DDM'&&eligible(e))||items.find(e=>e.category==='Kino'&&eligible(e))||items.find(eligible));
 out.replaceChildren();
 out.hidden=!event;
 if(!event)return;
 const art=el('div',null,'feature-art');art.innerHTML=artwork(event,true);
 const copy=el('div',null,'feature-copy');
 copy.append(el('p','Tip na společný čas','feature-label'),el('h2',event.title),el('p',readableDate(event)+(Number(event.price_czk)===0&&event.price_czk!=null?' · zdarma':''),'when'));
 const go=el('button','Mrknout na akci →');go.onclick=()=>{
  focusId=event.id;draw();
  const card=document.getElementById('e-'+event.id);
  if(card){card.scrollIntoView({block:'start'});card.querySelector('summary').focus({preventScroll:true});}
 };
 copy.append(go);out.append(art,copy);
}
function draw(){
 const [a,b]=windowDays();
 const children=[$('age1'),$('age2')].filter(n=>n.value!==''&&n.validity.valid).map(n=>({age:Number(n.value)}));
 const items=events.map(e=>({...e,...eventDistance(center,e)})).filter(e=>{
  if(onlySaved&&!saved.has(e.id))return false;
  if($('category').value&&e.category!==$('category').value)return false;
  if($('free').checked&&(e.price_czk==null||Number(e.price_czk)!==0))return false;
  if(!matchesAge(e,children,false)||e.km==null||e.km>Number($('radius').value))return false;
  if(!e.starts_at)return period==='all';
  const start=dk.format(new Date(e.starts_at)),end=dk.format(new Date(e.ends_at||e.starts_at));
  return start<=b&&end>=a;
 }).sort((e,f)=>(e.starts_at||'9999').localeCompare(f.starts_at||'9999'));
 $('status').textContent=busy?'Načítám místní akce…':error?'Akce se nepodařilo načíst. Zkus „Obnovit akce“.':items.length?'Výsledky: '+items.length:onlySaved?'Nic uloženého pro tento výběr.':'Pro tento výběr nejsou žádné akce.';
 makeFeature(items);
 const cards=items.map(e=>{
  const art=el('article',null,'card'+(focusId===e.id?' focus':''));
  art.id='e-'+e.id;
  const cover=el('div',null,'card-art');cover.innerHTML=artwork(e);art.append(cover);
  const body=el('div',null,'card-body');art.append(body);
  body.append(el('p',(e.category||'Akce')+' · '+readableDate(e),'tag'),el('h3',e.title),el('p',e.venue||e.city,'muted'));
  let price=e.price_czk==null?'Cena neuvedena':Number(e.price_czk)===0?'Zdarma':e.price_czk+' Kč';
  let age=e.min_age!=null?(e.max_age!=null?e.min_age+'–'+e.max_age+' let':'Od '+e.min_age+' let'):e.max_age!=null?'Do '+e.max_age+' let':'Věk neuveden';
  body.append(el('p',price+' · '+age+' · '+(e.approximate?'cca ':'')+(e.km<1?'< 1':Math.round(e.km))+' km','muted'));
  const box=el('details');box.append(el('summary','Podrobnosti'),el('p',e.description||'Podrobnosti ověř u pořadatele.'));
  const links=el('div',null,'details'), source=link('Původní zdroj',e.source_url);
  const target=e.latitude!=null&&e.longitude!=null?e.latitude+','+e.longitude:[e.venue,e.city].filter(Boolean).join(', ');
  if(source)links.append(source);if(target){const nav=link('Navigace','https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(target));if(nav)links.append(nav)}
  box.append(links);box.open=focusId===e.id;body.append(box);
  const save=el('button',saved.has(e.id)?'♥':'♡','save');
  save.setAttribute('aria-label',saved.has(e.id)?'Odebrat z uložených':'Uložit akci');
  save.setAttribute('aria-pressed',String(saved.has(e.id)));
  save.onclick=()=>{if(saved.has(e.id))saved.delete(e.id);else saved.add(e.id);write('saved',[...saved]);if(onlySaved)draw();else {save.textContent=saved.has(e.id)?'♥':'♡';save.setAttribute('aria-label',saved.has(e.id)?'Odebrat z uložených':'Uložit akci');save.setAttribute('aria-pressed',String(saved.has(e.id)));}};
  art.append(save);return art;
 });
 $('list').replaceChildren(...cards);
}
async function refresh(){
 if(busy)return;busy=true;error=false;draw();
 try{events=await loadEvents();const previous=$('category').value;
 const options=[['','Všechny'],...[...new Set(events.map(e=>e.category).filter(Boolean))].sort().map(x=>[x,x])];
 $('category').replaceChildren(...options.map(([value,label])=>new Option(label,value)));
 if(options.some(([value])=>value===previous))$('category').value=previous;
 }catch{error=true}finally{busy=false;draw()}
}
for(const btn of $('periods').querySelectorAll('button')){
 btn.onclick=()=>{focusId=null;period=btn.dataset.days;for(const b of $('periods').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===btn));draw()};
}
for(const id of ['age1','age2','category','free','radius']) $(id).onchange=()=>{
 write('ages',[$('age1').value,$('age2').value]);write('radius',$('radius').value);draw()
};
$('showFilters').onclick=()=>{const p=$('filters');p.hidden=!p.hidden;$('showFilters').setAttribute('aria-expanded',String(!p.hidden));};
$('saved').onclick=()=>{focusId=null;onlySaved=!onlySaved;$('saved').textContent=onlySaved?'♥':'♡';$('saved').setAttribute('aria-pressed',String(onlySaved));draw()};
$('manual').onclick=()=>{posRequest++;center=PILOT_CENTER;$('geo').textContent='Vybráno ručně: Jindřichův Hradec.';draw()};
$('gps').onclick=()=>{
 if(!navigator.geolocation){$('geo').textContent='Poloha není v tomto prohlížeči dostupná.';return}
 const request=++posRequest;$('geo').textContent='Zjišťuji polohu…';
 navigator.geolocation.getCurrentPosition(p=>{if(request!==posRequest)return;center=[p.coords.latitude,p.coords.longitude];$('geo').textContent='Poloha nalezena. Výběr je přepočítaný.';draw()},
 err=>{if(request!==posRequest)return;$('geo').textContent=err.code===1?'Poloha není povolená. Můžeš vybrat Jindřichův Hradec ručně.':'Polohu se nepodařilo zjistit. Zkus ruční výběr.'},{timeout:8000,maximumAge:60000});
};
$('reload').onclick=refresh;
refresh();
