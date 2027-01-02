// Haalt de ploegen van de veldrijdsters op uit de UCI-ranking veldrijden, per seizoen, en zet ze in disciplines/ploegen.json.
// Staat iemand daar zonder ploeg, dan telt de deelnemerslijst van de laatste Wereldbeker (ChronoRace, pdf). Leest dus pdf's met pdftotext.
// In de uitslagen zelf noemt de UCI bij het veldrijden geen ploeg. Afgesloten seizoenen halen we één keer op.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import * as U from './uci.mjs';
const PAD = 'disciplines/ploegen.json', oud = existsSync(PAD) ? JSON.parse(readFileSync(PAD, 'utf8')) : {}, D = JSON.parse(readFileSync('disciplines/cross.json', 'utf8'));
const sl = n => U.naamSleutel(n), naam = new Map(); for (const [n, , g] of D.namen) naam.set(sl(n), n);
// Uit een deelnemerslijst: onder de naam staat de ploeg, in hoofdletters, of niets
async function lijst(w) {
  const url = `https://chronorace.blob.core.windows.net/webresources/${w.datum.replace(/-/g, '')}_cro/entrylist.pdf`, r = await fetch(url, { headers: { 'User-Agent': 'koersvrouw-startlijsten/1.0' }, signal: AbortSignal.timeout(40000) });
  if (r.status === 404) return {}; if (!r.ok) throw Error('ChronoRace gaf ' + r.status);
  const t = execFileSync('pdftotext', ['-raw', '-', '-'], { input: Buffer.from(await r.arrayBuffer()), maxBuffer: 2e7 }).toString(), P = {};
  for (const b of t.split('\f')) if (/^(Start time.*)?\s*Women Elite\s*$/m.test(b)) { const R = b.split('\n').map(x => x.trim()); R.forEach((x, i) => { const m = x.match(/(?:^|\d\s+|\* ?)((?:\p{Lu}[\p{Lu}\p{M}'’-]+ )+\p{Lu}\p{Ll}[\p{L}\p{M}'’ -]*)$/u), n = m && vind(m[1]), q = R[i + 1] || ''; if (n && q.length > 3 && !/^[A-Z]{3} \d{4}/.test(q) && !/^\d+ |^(S-|\*)/.test(q) && !/\b(NAT|YOB)\b/.test(q) && !/ \p{Lu}\p{Ll}+$/u.test(q)) P[n] = q; }); }
  return P;
}
const vind = n => naam.get(sl(U.ALIAS[U.mooi(n)] || U.mooi(n))) || naam.get(sl(U.mooi(n)));
const nu = Date.now(), uit = {}, jaren = [...new Set(D.wedstrijden.map(w => w.s))];
for (const s of (await U.seizoenen(3)).filter(s => jaren.includes(s.Year))) {
  const klaar = +/-?\d+/.exec(s.EndDate)[0] < nu - 30 * 864e5;
  if (klaar && oud[s.Year]) { uit[s.Year] = oud[s.Year]; continue; }
  try {
    const v = `${s.Year}-01-01`, L = (await U.momenten(168, 3, s.Id)).sort((a, b) => a.dag < b.dag ? 1 : -1), dec = L.find(m => m.dag < v), P = {};
    // De ploeg van eind december, want toen was het seizoen in volle gang. Loopt het seizoen nog, dan de nieuwste eerst
    for (const m of (klaar ? [dec, L[0]] : [L[0], dec]).filter((m, i, l) => m && l.indexOf(m) === i)) for (const x of await U.ranking(168, 3, s.Id, m.id)) { const n = x.TeamName && vind(x.DisplayName); if (n && !P[n]) P[n] = x.TeamName.trim(); }
    if (Object.keys(P).length < 20) throw Error('maar ' + Object.keys(P).length + ' ploegen');
    const W = D.wedstrijden.filter(w => w.s === s.Year && w.klasse === 'CDM').reverse(), lijsten = (await Promise.all(W.map(w => lijst(w).catch(e => { console.log('Overgeslagen:', w.naam, '-', e.message); return {}; }))));
    for (const l of lijsten) for (const n in l) P[n] = P[n] || l[n];
    uit[s.Year] = P;
  } catch (e) { console.log('::warning::Veldritploegen ' + s.Year + ' niet bijgewerkt: ' + e.message); if (oud[s.Year]) uit[s.Year] = oud[s.Year]; }
}
writeFileSync(PAD, JSON.stringify(uit, (k, v) => v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1)) : v, 0).replace(/("\d{4}":)/g, '\n$1') + '\n');
console.log('Ploegen veldrijden:', Object.entries(uit).map(([j, p]) => j + ' ' + Object.keys(p).length).join(', '));
