// Praat met UCI DataRide, de officiële uitslagendienst van de UCI, en zet een koers om naar de rijen van nieuw.js.
import { setTimeout as wacht } from 'node:timers/promises';
const BASIS = 'https://dataride.uci.ch/iframe/', KOP = { 'User-Agent': 'koersvrouw-uitslagen/1.0', 'X-Requested-With': 'XMLHttpRequest' };
async function vraag(pad, velden, get) {
  const q = new URLSearchParams(velden);
  for (let poging = 1; ; poging++) {
    await wacht(150);   // rustig aan met de site van een ander
    try {
      const r = await fetch(BASIS + pad + '/' + (get ? '?' + q : ''), { method: get ? 'GET' : 'POST', headers: KOP, body: get ? undefined : q, signal: AbortSignal.timeout(40000) });
      if (!r.ok) throw Object.assign(new Error(`UCI gaf ${r.status} op ${pad}`), { vast: r.status === 403 || r.status === 404 });
      return await r.json();
    } catch (e) { if (e.vast || poging === 3) throw e; await wacht(3000 * poging); }
  }
}
export const dag = s => { const t = +/-?\d+/.exec(s)[0]; return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Zurich' }).format(t); };   // de UCI rekent in Zwitserse tijd
const pagina = { take: 500, skip: 0, page: 1, pageSize: 500 };
export const CATEGORIE = { 23: '', 27: 'belofte', 25: 'junior' };
export const VROUWEN = { 23: 'Women Elite', 27: 'Women Under 23', 25: 'Women Junior' };   // een kampioenschap bevat ook de mannen
// d = discipline: 10 is de weg, 3 veldrijden, 9 de baan
export const seizoenen = (d = 10) => vraag('GetRestrictedResultsDisciplineSeasons', { disciplineId: d }, true);
export async function koersen(seizoen, categorie, d = 10) {
  const f = {}; [['RaceTypeId', 0], ['CategoryId', categorie], ['SeasonId', seizoen]].forEach(([k, v], i) => { f[`filter[filters][${i}][field]`] = k; f[`filter[filters][${i}][value]`] = v; });
  return (await vraag('Competitions', { disciplineId: d, ...pagina, ...f, 'sort[0][field]': 'StartDate', 'sort[0][dir]': 'desc' })).data;
}
export const ritten = async (id, d = 10) => (await vraag('Races', { disciplineId: d, competitionId: id, ...pagina })).data;
export const onderdelen = (id, d = 10) => vraag('Events', { disciplineId: d, raceId: id });
export const uitslag = async (id, d = 10) => (await vraag('Results', { disciplineId: d, eventId: id, ...pagina })).data;

// ---- Omzetten ----
const plat = s => s.replace(/ł/gi, 'l').replace(/ø/gi, 'o').replace(/đ/gi, 'd').replace(/ß/g, 'ss').replace(/æ/gi, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const slug = s => plat(s).replace(/\b20\d\d\b/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const naamSleutel = s => plat(s).split(/[^\p{L}]+/u).filter(Boolean).sort().join(' ');
// "VAN DIJK Ellen" wordt "Ellen van Dijk"
export function mooi(s) {
  const w = s.trim().split(/\s+/); let n = 0; while (n < w.length - 1 && w[n] === w[n].toUpperCase()) n++;
  const net = x => /^(van|von|de|den|der|het|ten|ter|dos|da)$/i.test(x) ? x.toLowerCase() : x.toLowerCase().replace(/(^|[-'’])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
  return [...w.slice(n).map(x => x === x.toUpperCase() ? net(x) : x), ...w.slice(0, n).map(net)].join(' ');
}
// Zo schrijft de UCI sommige rensters, en zo heten ze in de app
export const ALIAS = { 'Eleonora Camilla Gasparrini': 'Eleonora Gasparrini', 'Catrin Ferguson': 'Cat Ferguson', 'Cecilie Ludwig': 'Cecilie Uttrup Ludwig', 'Ally Maree Wollaston': 'Ally Wollaston', 'Antonia Niedermaier-Bunte': 'Antonia Niedermaier',
  'Kasia Niewiadoma-Phinney': 'Katarzyna Niewiadoma', 'Kasia Niewiadoma': 'Katarzyna Niewiadoma', "Maria Apolonia van 't Geloof": "Marjolein van 't Geloof", 'Kim Le Court': 'Kimberley Le Court', 'Kim Le Court Pienaar': 'Kimberley Le Court', 'Emma Cecilie Norsgaard Bjerg': 'Emma Norsgaard', 'Neve Summer Bradbury': 'Neve Bradbury' };
// WorldTour-koersen herkennen aan hun naam. Eerste treffer telt.
const WT = [['tdu', /down under/], ['cadel', /cadel evans/], ['uae', /uae tour/], ['omloop', /nieuwsblad/], ['strade', /strade bianche/], ['binda', /binda/], ['msr', /san ?remo/], ['brugge', /brugge|bruges|de panne/], ['gw', /wevelgem/], ['ddv', /dwars door/],
  ['rvv', /ronde van vlaanderen|tour of flanders/], ['pr', /roubaix/], ['amstel', /amstel/], ['fleche', /fleche wallonne/], ['lbl', /liege/], ['burgos', /burgos/], ['itzulia', /itzulia/], ['giro', /giro d.?italia/], ['cph', /copenhagen/], ['suisse', /suisse|switzerland/],
  ['tdf', /tour de france/], ['britain', /britain/], ['lorient', /lorient|plouay/], ['romandie', /romandie/], ['vuelta', /vuelta espana|la vuelta/], ['chong', /chongming/], ['drenthe', /drenthe/]];
export function koersSleutel(c, cat, tijdrit, ronde) {
  const voor = CATEGORIE[cat], s = slug(c.CompetitionName);
  if (!voor && /WWT/.test(c.ClassCode)) { const k = WT.find(([, r]) => r.test(s.replace(/-/g, ' '))); if (k) return k[0]; }
  return (voor ? voor + '-' : '') + s + (tijdrit && !ronde ? '-tijdrit' : '');
}
export function niveau(c, cat, etappe) {
  const k = c.ClassCode || '';
  if (CATEGORIE[cat]) return CATEGORIE[cat];
  if (/WWT/.test(k)) return etappe ? 'etappe' : 'wwt';
  if (etappe) return 'etappe2';
  if (/^(CM|JO)$/.test(k) || (k === 'CC' && /^UEC/i.test(c.CompetitionName))) return 'top';
  return k === 'CN' ? 'nk' : /Pro/.test(k) ? 'pro' : /\.1$/.test(k) ? 'klein' : 'klein2';
}
const sec = s => s.split(':').reduce((a, b) => a * 60 + parseFloat(b), 0);
// Volgorde, achterstanden in seconden en uitvallers uit de ruwe uitslag
export function leesUitslag(R) {
  const op = [], tijden = [], uit = []; let t0 = null, vorig = 0, bruikbaar = 0;
  for (const r of [...R].sort((a, b) => a.SortOrder - b.SortOrder)) {
    const irm = (r.Irm || '').trim().toUpperCase(), rest = { naam: r.DisplayName, geboren: r.BirthDate ? +dag(r.BirthDate).slice(0, 4) : 0, ploeg: (r.TeamName || '').trim() };
    if (!rest.naam || irm === 'DNS') continue;
    if (irm || !r.RankNumber) { uit.push(rest); continue; }
    const v = (r.ResultValue || '').trim().replace(/["”]/g, '');
    if (/^\+/.test(v)) { vorig = sec(v.slice(1)); bruikbaar++; } else if (/^\d+(:\d+)*(\.\d+)?$/.test(v) && v.includes(':')) { const t = sec(v); if (t0 === null) t0 = t; vorig = t >= t0 * .5 ? t - t0 : t; bruikbaar++; }
    op.push(rest); tijden.push(Math.max(0, Math.round(vorig)));
  }
  // Kopgroep: iedereen vooraan binnen drie seconden
  let groep = 0; if (bruikbaar > 1) while (groep < tijden.length && tijden[groep] <= 3) groep++;
  // Lopen de tijden vooraan door elkaar, dan zijn ze niet te vertrouwen
  if (tijden.slice(0, 20).some((t, i) => i && t < tijden[i - 1])) bruikbaar = 0;
  return { op, uit, groep, tijden: bruikbaar > 1 ? tijden : 0 };
}

// ---- Ranking (voor de ploegen in het veldrijden) ----
// De dagen waarop een ranking is berekend: [{ id, dag }]
export const momenten = async (ranking, d, seizoen) => (await vraag('GetRankingMoments', { rankingId: ranking, disciplineId: d, disciplineSeasonId: seizoen }, true)).filter(m => m.Id).map(m => ({ id: m.Id, dag: m.Name.split('/').reverse().join('-') }));
export async function ranking(id, d, seizoen, moment) {
  const f = {}; [['RaceTypeId', 0], ['CategoryId', 23], ['SeasonId', seizoen], ['MomentId', moment], ['CountryId', 0], ['IndividualName', ''], ['TeamName', '']].forEach(([k, v], i) => { f[`filter[filters][${i}][field]`] = k; f[`filter[filters][${i}][value]`] = v; });
  return (await vraag('ObjectRankings', { rankingId: id, disciplineId: d, rankingTypeId: 1, take: 400, skip: 0, page: 1, pageSize: 400, ...f })).data;
}
