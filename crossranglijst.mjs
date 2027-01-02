// Ranglijst van het veldrijden. Zelfde idee als maak-rang.mjs voor de weg: punten voor de eerste twintig,
// zware crossen en recente uitslagen tellen meer, gedeeld door het aantal starts. De beste krijgt 100.
import { PUNTEN, dagnr } from './disciplinemodel.mjs';
const STARTS = 5;   // minstens zoveel starts in het seizoen
export const gewicht = w => w.groep === 'kamp' ? 1.2 : w.groep === 'cdm' ? 1 : /superprestige|x[²2]o|exact/i.test(w.naam) ? .5 : w.groep === 'cn' ? .3 : .25;
// Stand op de dag eind. Loopt het seizoen nog, dan tellen de starts van het laatste jaar, zodat de lijst in september niet leeg is
export function stand(W, eind, seizoen, lopend) {
  const E = dagnr(eind), R = new Map();
  for (const w of W) {
    const t = E - w.dag; if (t < 0 || t > 1500) continue;
    const g = .5 ** (t / 365), k = gewicht(w), nu = lopend ? t <= 365 : w.s === seizoen;
    w.veld.forEach((r, i) => {
      const x = R.get(r) || { starts: 0, p: 0, d: 0, best: [] }, p = i < w.top.length && PUNTEN[i] || 0; R.set(r, x);
      if (nu) x.starts++; x.p += g * k * p; x.d += g * Math.sqrt(k); if (p) x.best.push([g * k * p, w, i + 1]);
    });
  }
  const L = [...R].filter(([, x]) => x.starts >= STARTS && x.p).map(([id, x]) => ({ id, s: (x.p / (x.d + 1)) ** .6, best: x.best.sort((a, b) => b[0] - a[0] || b[1].dag - a[1].dag).slice(0, 5).map(([, w, plek]) => ({ w, plek })) })).sort((a, b) => b.s - a.s || a.id - b.id), m = L.length ? L[0].s : 1;
  return L.map((x, i) => ({ ...x, plek: i + 1, s: x.s / m * 100 }));
}
// Alle seizoenen, nieuwste eerst. De eerste twee seizoenen in onze gegevens zijn alleen aanloop
export function standen(W, vandaag) {
  const tel = new Map(); for (const w of W) tel.set(w.s, (tel.get(w.s) || 0) + 1);
  const S = [...tel].filter(([, n]) => n >= 4).map(([s]) => s).sort((a, b) => b - a), nu = S[0];
  return S.slice(0, -1).map(s => { const l = W.filter(w => w.s === s).map(w => w.datum).sort(), eind = l.at(-1), lopend = s === nu && vandaag < `${s}-03-01`; return { s, eind, lijst: stand(W, eind, s, lopend) }; });
}

// Ploeg in een veldritseizoen: uit disciplines/ploegen.json (haal-crossploegen.mjs), en anders de ploeg op de weg
const KORT = [[/^777.*/, '777'], [/^team visma.*/i, 'Visma-Lease a Bike'], [/^team sd worx.*protime/i, 'SD Worx-Protime'], [/^team sd worx$/i, 'SD Worx'], [/^canyon\/\/sram.*/i, 'Canyon-SRAM'], [/^lidl ?- ?trek$/i, 'Lidl-Trek'], [/^baloise verzekeringen.*/i, 'Baloise Lions'], [/^(baloise .*lions)$/i, '$1'], [/^cxd trek.*/i, 'CXD Trek Bikes'], [/^as bike.*/i, 'AS Bike Racing'], [/^a\.s bike.*/i, 'AS Bike Racing'], [/^specialized tmrw$/i, 'Specialized TMRW'], [/^ale /i, 'Alé '], [/^iko - crelan$/i, 'IKO-Crelan']];
// Rond 1 januari wisselen rensters op de weg van ploeg. In het lopende seizoen telt daarna dus de nieuwe
export const ploegen = (P, DATA, vandaag) => (naam, s) => {
  const p = P[s] && P[s][naam]; if (!p) return vandaag >= `${s}-01-01` && vandaag < `${s}-07-01` && DATA.ploeg(naam, String(s)) || DATA.ploeg(naam, String(s - 1));
  let t = p.replace(/\s+/g, ' ').trim(); for (const [r, n] of KORT) if (r.test(t)) { t = t.replace(r, n); if (/[a-z]/.test(n.replace(/\$1/, ''))) return t.replace(/^Alé (.*)/, (_, x) => 'Alé ' + DATA.ploegnaam(x)); break; }
  return DATA.ploegnaam(t).replace(/ (Cycling Team|CX Team|Cyclo Cross Team|CT|Team Mb)$/i, '').replace(/ ?- /g, '-').replace(/\b(DE|VAN|MA|PRO) (?=\p{Lu}\p{Ll}|$)/gu, x => x[0] + x.slice(1).toLowerCase()).replace(/ BY /g, ' by ').replace(/ P\/B /g, ' p/b ');
};
