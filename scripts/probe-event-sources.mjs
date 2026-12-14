#!/usr/bin/env node
/**
 * Rodinny radar — lightweight nationwide event discovery probe.
 * Node 18+, no third-party packages. Does not publish unverified events.
 * Usage: node scripts/probe-event-sources.mjs
 */
import { writeFile, mkdir } from 'node:fs/promises';

const sources = [
  { id: 'ceska-skalice', city: 'Česká Skalice', url: 'https://www.ceskaskalice.cz/volny-cas/kultura/kulturni-kalendar/' },
  { id: 'zatec', city: 'Žatec', url: 'https://www.mesto-zatec.cz/kalendar-akci-3/' },
  { id: 'hradec-kralove', city: 'Hradec Králové', url: 'https://www.hkinfo.cz/cs/kalendar-akci' },
  { id: 'hradec-nad-moravici', city: 'Hradec nad Moravicí', url: 'https://www.ichradec.cz/co-se-u-nas-deje/kalendar-akci-na-hradci/' },
];
const clean = value => String(value ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const jsonLdBlocks = html => [...html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map(x => x[1]);
function eventNodes(node) {
  if (Array.isArray(node)) return node.flatMap(eventNodes);
  if (!node || typeof node !== 'object') return [];
  const type = Array.isArray(node['@type']) ? node['@type'] : [node['@type']];
  return [...(type.some(x => typeof x === 'string' && /(^|:)Event$/.test(x)) ? [node] : []),
    ...Object.entries(node).filter(([k]) => k !== '@context').flatMap(([,v]) => eventNodes(v))];
}
function extract(html, source) {
  const events = [];
  for (const block of jsonLdBlocks(html)) {
    try {
      for (const e of eventNodes(JSON.parse(block))) {
        if (!e.name || !e.startDate) continue;
        events.push({
          title: clean(e.name), start_at: e.startDate, end_at: e.endDate ?? null,
          description: clean(e.description), source_url: e.url || source.url,
          city: source.city, source_id: source.id,
          venue: clean(typeof e.location === 'object' ? e.location?.name : e.location),
          image_url: typeof e.image === 'string' ? e.image : (Array.isArray(e.image) ? e.image[0] : null),
          status: 'needs_review', age_min: null, age_max: null,
        });
      }
    } catch { /* malformed JSON-LD is ignored, never fabricated */ }
  }
  return events;
}
const results = await Promise.all(sources.map(async source => {
  try {
    const response = await fetch(source.url, { headers: { 'User-Agent': 'RodinnyRadarResearchBot/0.1 (+https://github.com/jakubstrelec12-debug/rodinny-radar)' }, signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const html = await response.text();
    return { ...source, reachable: true, structured_events: extract(html, source), requires_adapter: !jsonLdBlocks(html).length || !extract(html, source).length };
  } catch (error) {
    return { ...source, reachable: false, error: String(error), structured_events: [], requires_adapter: true };
  }
}));
await mkdir('reports', { recursive: true });
await writeFile('reports/event-source-probe.json', JSON.stringify({ checked_at: new Date().toISOString(), sources: results }, null, 2));
for (const r of results) console.log([r.city, r.reachable ? 'OK' : 'ERROR', r.structured_events.length + ' JSON-LD events', r.requires_adapter ? 'adapter needed' : 'structured'].join(' | '));
console.log('Saved reports/event-source-probe.json. No events were published.');
