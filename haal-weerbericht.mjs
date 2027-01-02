// Haalt de weersverwachting op voor crossen en grote eendagskoersen in de komende week en zet die in disciplines/weer.json.
// Bron: Open-Meteo, gratis voor niet-commercieel gebruik met bronvermelding. Verdient de site geld, dan is een abonnement nodig.
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
const c = vm.createContext({ console }); c.window = c;
for (const f of ['weer', 'uitslagen', 'nieuw', 'finish', 'data']) vm.runInContext(readFileSync(f + '.js', 'utf8'), c);
const DATA = vm.runInContext('DATA', c), URL_ = process.env.WEER_URL || 'https://api.open-meteo.com/v1/forecast';
const vandaag = process.env.VANDAAG || new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Amsterdam' }), plus = (s, n) => new Date(Date.parse(s) + n * 864e5).toISOString().slice(0, 10), tot = plus(vandaag, 7);
// Plaats per cross, op een paar kilometer nauwkeurig. Een cross zonder plaats hier krijgt geen weer
const PLEK = [[/zonhoven/i, 50.99, 5.37], [/koksijde|vlaamse duinen/i, 51.11, 2.65], [/namur/i, 50.46, 4.86], [/gavere/i, 50.93, 3.66], [/hulst/i, 51.28, 4.05], [/antwerpen|scheldecross/i, 51.22, 4.37], [/dublin/i, 53.4, -6.37], [/besan/i, 47.24, 6.02], [/dendermonde/i, 51.03, 4.1], [/benidorm/i, 38.55, -.13], [/maasmechelen|be-mine/i, 50.99, 5.68], [/hoogerheide/i, 51.42, 4.32], [/t[áa]bor/i, 49.41, 14.66], [/flamanville/i, 49.53, -1.87], [/terralba/i, 39.72, 8.64], [/ostrava/i, 49.82, 18.26], [/glasgow/i, 55.86, -4.25], [/ruddervoorde/i, 51.1, 3.2], [/overijse|druivencross/i, 50.77, 4.53], [/koppenberg/i, 50.81, 3.6], [/niel|jaarmarkt/i, 51.11, 4.34], [/merksplas|aardbeien|aarbeien/i, 51.36, 4.86], [/hamme|flandrien/i, 51.1, 4.14], [/loenhout|azencross/i, 51.4, 4.64], [/diegem/i, 50.89, 4.43], [/sven nys/i, 50.98, 4.83], [/noordzee|middelker/i, 51.18, 2.82], [/lille|krawaten/i, 51.24, 4.82], [/bruss/i, 50.82, 4.4], [/oostmalle/i, 51.3, 4.74], [/heusden/i, 50.99, 5.26], [/gullegem/i, 50.84, 3.2], [/hofstade/i, 50.99, 4.5], [/bollekes/i, 51.2, 4.42], [/oostende|wellington/i, 51.22, 2.9], [/gemert/i, 51.56, 5.68], [/bilzen/i, 50.87, 5.52], [/otegem/i, 50.81, 3.43], [/maldegem/i, 51.21, 3.45], [/waasland|sint-niklaas/i, 51.17, 4.14]];
const plek = k => { const p = PLEK.find(x => x[0].test(k.naam + ' ' + k.plaats)); return p && p.slice(1); };
const KAL = JSON.parse(readFileSync('disciplines/kalender.json', 'utf8')).cross || [], { dagVan } = await import('./maak-disciplines.mjs');
const wie = [...KAL.map(k => [`cross ${k.start} ${k.naam}`, dagVan('cross', k), plek(k)]), ...DATA.kalender.filter(k => k.start === k.eind).map(k => [k.koers, k.start, DATA.plaats[k.koers]])].filter(x => x[1] >= vandaag && x[1] <= tot && x[2]);
let oud = {}; try { oud = JSON.parse(readFileSync('disciplines/weer.json', 'utf8')); } catch {}
const uit = Object.fromEntries(Object.entries(oud).filter(([, w]) => w.datum >= vandaag)); let n = 0;
for (const [code, datum, [lat, lon]] of wie) try {
  const r = await fetch(URL_ + '?' + new URLSearchParams({ latitude: lat, longitude: lon, daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum,wind_speed_10m_max', timezone: 'auto', past_days: 7, forecast_days: 9 }), { signal: AbortSignal.timeout(20000) }), j = await r.json();
  if (!r.ok || j.error) throw Error(j.reason || 'status ' + r.status);
  const d = j.daily, i = d.time.indexOf(datum), v = k => d[k].slice(i - 7, i + 1); if (i < 7) throw Error('dag ontbreekt');
  const w = { datum, op: vandaag, max: d.temperature_2m_max[i], min: d.temperature_2m_min[i], wind: d.wind_speed_10m_max[i], regen: v('precipitation_sum'), sneeuw: v('snowfall_sum') };
  if ([w.max, w.min, w.wind, ...w.regen, ...w.sneeuw].some(x => typeof x !== 'number')) throw Error('onvolledig');
  uit[code] = w; n++; await new Promise(r => setTimeout(r, 200));
} catch (e) { console.log(code + ': ' + e.message); }
writeFileSync('disciplines/weer.json', '{\n' + Object.entries(uit).map(([k, w]) => JSON.stringify(k) + ':' + JSON.stringify(w)).join(',\n') + '\n}\n');
console.log(`Weer voor ${n} van de ${wie.length} koersen`); if (wie.length && !n) process.exit(1);
