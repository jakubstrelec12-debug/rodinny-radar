import {eventDistance,matchesAge,PILOT_CENTER} from './data.js';

const calendar=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Prague',year:'numeric',month:'2-digit',day:'2-digit'});
export function dayKey(value){
 const d=new Date(value);if(!Number.isFinite(d.getTime()))return null;
 const parts=Object.fromEntries(calendar.formatToParts(d).map(p=>[p.type,p.value]));
 return `${parts.year}-${parts.month}-${parts.day}`;
}
function addDays(key,n){const d=new Date(key+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
export function matchesPeriod(event,period='Vše',now=new Date()){
 if(event.kind==='place'||!event.starts_at)return false;
 const today=dayKey(now),first=dayKey(event.starts_at),last=dayKey(event.ends_at||event.starts_at);
 if(!first||!last||last<today)return false;
 if(period==='Vše')return true;
 let start=today,end=today;
 if(period==='Zítra')start=end=addDays(today,1);
 if(period==='7 dní')end=addDays(today,6);
 if(period==='Víkend'){
  const weekday=new Date(today+'T12:00:00Z').getUTCDay();
  start=addDays(today,weekday===0?0:(6-weekday+7)%7);
  end=addDays(start,weekday===0?0:1);
 }
 return first<=end&&last>=start;
}
export const fold=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function discover(items,{mode='events',period='Vše',environment='all',category='Vše',free=false,text='',center=PILOT_CENTER,radius=30,children=[],all=true}={},now=new Date()){
 const needle=fold(text).trim();
 return items.filter(e=>(mode==='places'?e.kind==='place':matchesPeriod(e,period,now)))
  .filter(e=>(category==='Vše'||e.category===category)&&(!free||(e.price_czk!=null&&Number(e.price_czk)===0)))
  .filter(e=>environment==='all'||e.environment===environment||e.environment==='both')
  .filter(e=>!needle||fold([e.title,e.city,e.venue,e.category].join(' ')).includes(needle))
  .map(e=>({...e,...eventDistance(center,e)}))
  .filter(e=>e.km!=null&&e.km<=radius&&matchesAge(e,children,all))
  .sort((a,b)=>mode==='places'?a.km-b.km:Date.parse(a.starts_at)-Date.parse(b.starts_at)||a.km-b.km);
}
export function priceLabel(event){
 if(event.price_czk==null)return 'Cena neuvedena';
 if(Number(event.price_czk)===0)return 'Zdarma';
 return event.price_czk+' Kč'+(event.practical?.price_unit?' / '+event.practical.price_unit:'');
}
export function ageLabel(event){
 if(event.practical?.age_note)return event.practical.age_note;
 return event.min_age!=null&&event.max_age!=null?event.min_age+'–'+event.max_age+' let':event.min_age!=null?'Od '+event.min_age+' let':event.max_age!=null?'Do '+event.max_age+' let':'Věk neuveden';
}
export function registrationLabel(event){
 if(event.practical?.booking_note)return event.practical.booking_note;
 if(event.practical?.registration_required===true)return 'Přihlášení nebo rezervace je nutná.';
 if(event.practical?.registration_required===false)return 'Bez předchozí rezervace.';
 return 'Nutnost rezervace není uvedena. Ověřte ji u pořadatele.';
}
export function dateLabel(event){
 if(event.kind==='place')return 'Bez pevného termínu';
 if(!event.starts_at)return 'Termín neuveden';
 const first=new Date(event.starts_at),last=event.ends_at?new Date(event.ends_at):null;
 const fmt=d=>d.toLocaleDateString('cs-CZ',{timeZone:'Europe/Prague',day:'numeric',month:'long'});
 const time=d=>d.toLocaleTimeString('cs-CZ',{timeZone:'Europe/Prague',hour:'2-digit',minute:'2-digit'});
 if(last&&dayKey(first)!==dayKey(last))return fmt(first)+' – '+fmt(last);
 if(event.practical?.all_day)return fmt(first)+' · během otevírací doby';
 return fmt(first)+' · '+time(first)+(last?'–'+time(last):'');
}
