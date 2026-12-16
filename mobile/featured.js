export function pickFeatured(items, now = Date.now()) {
  const cutoff=now+7*86400000;
  const upcoming=e=>{
    const start=e.starts_at?Date.parse(e.starts_at):NaN;
    return start>=now&&start<=cutoff;
  };
  return items.find(e=>e.title==='Za zvířátky do DDM'&&upcoming(e))||
    items.find(e=>e.category==='Kino'&&upcoming(e))||items.find(upcoming)||null;
}
