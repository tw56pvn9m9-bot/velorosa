// Maakt rensters/<naam>.html: een profiel met de ontwikkeling per onderdeel. Wordt aangeroepen door maak-site.mjs.
// De cijfers komen uit profieldata.json (maak-profieldata.mjs). De lijngrafiek tekent profiel.js.
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { naam as crossNaam, land, slug } from './disciplinenamen.mjs';
import { ploegen } from './crossranglijst.mjs';
const NAAM = { alg: 'Algemeen', cross: 'Veldrijden', vlak: 'Vlak', sprint: 'Sprinten', heuvel: 'Heuvels', klim: 'Bergen', kassei: 'Kasseien', tijdrit: 'Tijdrijden', ronde: 'Rondes' };
const WAT = { alg: 'Alle koersen op de weg samen.', cross: 'Alle grote crossen.', vlak: 'Vlakke koersen en etappes.', sprint: 'Koersen die eindigden in een sprint van een grote groep.', heuvel: 'Heuvelkoersen en heuveletappes.', klim: 'Bergetappes, en deels zware heuvelkoersen.', kassei: 'Koersen met kasseien.', tijdrit: 'Individuele tijdritten.', ronde: 'Eindklassementen van rondes.' };
const DATA_PAD = 'profieldata.json', V = existsSync(DATA_PAD) ? JSON.parse(readFileSync(DATA_PAD, 'utf8')) : null;
export const profiel = n => V && V.P[n] ? `/rensters/${slug(n)}.html` : '';
const sz = (k, j) => k === 'cross' ? j - 1 + '/' + String(j).slice(2) : String(j), rond = Math.round;

export function maak({ pagina, esc, datum, DATA, RANG, analyse, cross }) {
  if (!V) return 0;
  const teams = ploegen(existsSync('disciplines/ploegen.json') ? JSON.parse(readFileSync('disciplines/ploegen.json', 'utf8')) : {}, DATA, V.vandaag), CW = new Map(JSON.parse(readFileSync('disciplines/cross.json', 'utf8')).wedstrijden.map(w => [w.id + w.datum, w]));
  rmSync('rensters', { recursive: true, force: true }); mkdirSync('rensters');
  // Het verschil in woorden. Eerst afronden, zodat het klopt met de getallen die je ziet
  const pijl = d => d >= 1 ? `<span class="pijl op">▲ ${d} beter</span>` : d <= -1 ? `<span class="pijl af">▼ ${-d} minder</span>` : '<span class="pijl">gelijk</span>';
  const punten = n => n === 1 ? '1 punt' : n + ' punten';
  const namen = Object.keys(V.P), opWeg = namen.filter(n => V.P[n].weg).sort((a, b) => V.P[a].weg - V.P[b].weg), opVeld = namen.filter(n => V.P[n].veld).sort((a, b) => V.P[a].veld - V.P[b].veld);
  for (const n of namen) {
    const p = V.P[n], nuJ = k => k === 'cross' ? V.cross : V.nu;
    // Per onderdeel: eindstand per seizoen, en het verschil met het vorige seizoen
    const K = Object.keys(NAAM).filter(k => p.reeks[k]).map(k => {
      const jaren = Array.from({ length: nuJ(k) - (k === 'cross' ? 2022 : 2021) }, (_, i) => nuJ(k) - i).reverse().filter(j => j > (k === 'cross' ? 2022 : 2020)), eind = j => { const r = p.reeks[k][j]; return r && (j === nuJ(k) ? r.filter(Boolean).at(-1) : r.at(-1)) || null; };
      if (k !== 'cross') jaren.unshift(2021); const L = [...new Set(jaren)].map(j => ({ j, v: eind(j) })), nu = L.at(-1).v, vorig = L.at(-2) && L.at(-2).v, met = L.filter(x => x.v), top = met.length ? met.reduce((a, b) => rond(b.v[0]) >= rond(a.v[0]) ? b : a) : null;
      return { k, L, nu, vorig, met, top, d: nu && vorig ? rond(nu[0]) - rond(vorig[0]) : null };
    }).filter(x => x.met.length);
    const los = K.filter(x => x.k === 'alg' || x.k === 'cross'), ter = K.filter(x => x.k !== 'alg' && x.k !== 'cross').sort((a, b) => (b.nu ? b.nu[0] : -1) - (a.nu ? a.nu[0] : -1)), alle = [...los.sort((a, b) => (p.weg || 999) <= (p.veld || 999) ? 0 : a.k === 'cross' ? -1 : 1), ...ter];
    const alg = K.find(x => x.k === 'alg'), cr = K.find(x => x.k === 'cross'), ploeg = p.weg && DATA.ploeg(n, String(V.nu + (V.totCross.slice(0, 4) > V.nu ? 1 : 0))) || '', cp = cr && cr.nu ? teams(n, V.cross) : '', lft = p.geboren ? V.nu - p.geboren : 0;

    // ---- In het kort ----
    const Z = [], metNu = ter.filter(x => x.nu), sterk = [...metNu].sort((a, b) => a.nu[1] - b.nu[1] || b.nu[0] - a.nu[0])[0], op = [...metNu, ...(cr && cr.nu ? [cr] : [])].filter(x => x.d !== null), mee = [...op].sort((a, b) => b.d - a.d)[0], af = [...op].sort((a, b) => a.d - b.d)[0], lk = x => NAAM[x.k].toLowerCase(), van = x => `van ${rond(x.vorig[0])} naar ${rond(x.nu[0])}`;
    if (alg && alg.nu) { const e = alg.met[0]; Z.push(`${n} staat ${alg.nu[1]}e op de ranglijst van de weg, van de ${V.aantal} rensters.` + (e.j < V.nu ? ` Eind ${e.j} was dat plek ${e.v[1]}.` : '')); }
    if (cr && cr.nu) Z.push(alg && alg.nu ? `In het veldrijden staat ze ${cr.nu[1]}e.` : `${n} staat ${cr.nu[1]}e op de ranglijst van het veldrijden.`);
    if (sterk) Z.push(`Haar sterkste onderdeel is ${lk(sterk)}: daar staat ze ${sterk.nu[1]}e.`);
    if (mee && mee.d >= 3) Z.push(`Het meest vooruit ging ze bij ${lk(mee)}, ${van(mee)}.`);
    if (af && af.d <= -3) Z.push(`Het meest leverde ze in bij ${lk(af)}, ${van(af)}.`);
    if (op.length > 1 && mee.d < 3 && af.d > -3) Z.push('Vergeleken met een seizoen eerder veranderde er weinig.');

    // ---- In één oogopslag ----
    const balk = x => { const a = x.vorig && x.vorig[0], b = x.nu && x.nu[0], pl = v => v[1] + 'e';
      return `<li><b>${NAAM[x.k]}</b><span class="baan" role="img" aria-label="${x.nu ? `Nu ${rond(b)}` : 'Nu te weinig koersen'}${x.vorig ? `, een seizoen eerder ${rond(a)}` : ''}">${a !== null && a !== undefined && b !== null && b !== undefined ? `<i class="weg" style="left:${Math.min(a, b)}%;width:${Math.abs(a - b).toFixed(1)}%"></i>` : ''}${x.vorig ? `<i class="toen" style="left:${a}%"></i>` : ''}${x.nu ? `<i class="nu" style="left:${b}%"></i>` : ''}</span><span class="k">${x.nu ? rond(b) : '–'}</span><span class="re">${x.nu ? `<span class="z">${pl(x.nu)}</span>` : '<span class="z">te weinig koersen</span>'}${x.d !== null ? pijl(x.d) : x.nu ? '<span class="pijl">nieuw</span>' : ''}</span></li>`; };

    // ---- Per onderdeel, door de jaren heen ----
    const titel = (k, [w, dat, et], jaar = true) => { const j = jaar ? ' ' + dat.slice(0, 4) : ''; let t, h; if (k === 'cross') { const c = CW.get(w + dat); t = (c ? crossNaam('cross', c) : '') + j; h = cross.get(w + dat); h = h && '/' + h; } else { t = DATA.koersen[w].naam.replace(/ 20\d\d$/, '') + j + (et ? ', etappe ' + et : ''); h = analyse(w, dat, et); } return h ? `<a href="${h}">${esc(t)}</a>` : esc(t); };
    const beste = x => (p.best[x.k] || []).filter(b => b[3]).map(r => `<li><b>${r[3]}e</b> ${titel(x.k, r)}</li>`).join('');

    // ---- Beste prestaties van het jaar, bovenaan ----
    const telling = ({ z, p, e }) => !p ? 'Geen podiumplaatsen. Dit zijn haar beste uitslagen.' : `${z ? `${z} ${z === 1 ? 'zege' : 'zeges'} en in totaal ${p} ${p === 1 ? 'podiumplaats' : 'podiumplaatsen'}` : `${p} ${p === 1 ? 'podiumplaats' : 'podiumplaatsen'}, geen zege`}${e ? ', etappes meegeteld' : ''}.`;
    const jaren = ['alg', 'cross'].filter(k => p.jaar[k] && p.jaar[k].b.length).sort((a, b) => a === b ? 0 : (a === 'cross') === ((p.veld || 999) < (p.weg || 999)) ? -1 : 1), prestaties = jaren.map(k => `<div><h3>${k === 'cross' ? 'Veldrijden' : 'Op de weg'} ${sz(k, nuJ(k))}</h3><p>${telling(p.jaar[k])}</p><ul class="top">${p.jaar[k].b.map(r => `<li><span class="rug k">${r[3]}</span><span><b>${titel(k, r, false)}</b><span class="z sub">${datum(r[1])}</span></span></li>`).join('')}</ul></div>`).join('');
    const zin = x => { const e = x.met[0], l = x.met.at(-1), d = rond(l.v[0]) - rond(e.v[0]); if (!x.nu) return `Nu te weinig ${x.k === 'cross' ? 'crossen' : 'koersen'} voor een score. Haar beste seizoen was ${sz(x.k, x.top.j)}, met plek ${x.top.v[1]}.`;
      return x.met.length < 2 ? 'Haar eerste seizoen met een score op dit onderdeel.' : `${d > 0 ? `${punten(d)} beter dan in` : d < 0 ? `${punten(-d)} minder dan in` : 'Even hoog als in'} ${sz(x.k, e.j)}. ${x.top.j === nuJ(x.k) ? 'Dit is haar beste seizoen tot nu toe.' : `Haar beste seizoen was ${sz(x.k, x.top.j)}, met plek ${x.top.v[1]}.`}`; };
    const kaart = x => `<div class="onderdeel"><div class="ok"><h3>${NAAM[x.k]}</h3>${x.d !== null ? pijl(x.d) : ''}</div><p class="z">${WAT[x.k]}</p><div class="kolommen">${x.L.map(({ j, v }) => `<div${j === nuJ(x.k) ? ' class="nu"' : ''}><span class="vak">${v ? `<b>${rond(v[0])}</b><i style="height:${Math.max(v[0] * .8, 1).toFixed(1)}%"></i>` : '<b class="z">–</b>'}</span><span class="jaar">${sz(x.k, j)}</span><span class="z">${v ? v[1] + 'e' : ''}</span></div>`).join('')}</div><p>${zin(x)}</p>${beste(x) ? `<p class="z">Telt het zwaarst mee:</p><ul>${beste(x)}</ul>` : ''}</div>`;

    // ---- Alles als tabel ----
    const tabel = (L, kop) => L.length ? `<div class="schuif"><table><thead><tr><th>${kop}</th>${L[0].L.map(({ j }) => `<th>${sz(L[0].k, j)}</th>`).join('')}</tr></thead><tbody>${L.map(x => `<tr><td>${NAAM[x.k]}</td>${x.L.map(({ v }) => `<td>${v ? `${rond(v[0])} <span class="z">${v[1]}e</span>` : '–'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '';
    const lijst = p.weg ? opWeg : opVeld, i = lijst.indexOf(n), buur = (m, t) => m ? `<a href="${profiel(m)}">${t}: ${esc(m)}</a>` : '';
    const feit = [[alg && alg.nu, 'op de weg', alg], [cr && cr.nu, 'in het veldrijden', cr]].filter(x => x[0]).map(([v, t]) => `<div><div class="k">${v[1]}e</div>${t}</div>`).join('');
    const J = { n: Object.fromEntries(alle.map(x => [x.k, NAAM[x.k]])), r: Object.fromEntries(alle.map(x => [x.k, p.reeks[x.k]])), nu: V.nu, cross: V.cross,
      t: { van: 'Van {a} naar {b}: {d}.', beter: '{n} beter', minder: '{n} minder', gelijk: 'gelijk gebleven', punt: '1 punt', punten: '{n} punten', sinds: 'Vanaf {m} gemeten.', een: 'Nog te weinig gegevens om een verschil te laten zien.', start: 'Begin', plek: '{p}e', as: 'Score aan het eind van elke maand. Tik op de grafiek voor de cijfers.', top: 'De beste krijgt altijd 100. Ze stond het hele seizoen bovenaan, daarom is de lijn vlak.', geen: 'geen score', beschrijf: 'Lijngrafiek. Gebruik de pijltjestoetsen om per maand te kijken.' } };
    const sub = [ploeg, cp && cp !== ploeg ? (ploeg ? 'in het veld ' : '') + cp : '', p.land ? land(p.land) : '', lft ? lft + ' jaar' : ''].filter(Boolean).join(', ');
    pagina(`rensters/${slug(n)}.html`, '/ranglijst.html', `${n}: profiel en ontwikkeling | De Koersvrouw`, `Hoe goed is ${n}, en hoe ontwikkelt ze zich? ${Z.slice(0, 3).join(' ')}`.slice(0, 300),
      `<div class="kop b"><p class="pad"><a href="${p.weg ? '/ranglijst.html' : '/veldrijden/ranglijst.html'}">Ranglijst</a></p><h1>${esc(n)}</h1><p>${esc(sub)}</p><div class="cijfers">${feit}</div></div>
<section class="b">${prestaties ? `<h2>Beste prestaties van het jaar</h2><div class="kol jaartop">${prestaties}</div><h2 class="ruim">In het kort</h2>` : ''}<p class="kern">${esc(Z.join(' '))}</p>
<h2 class="ruim">In één oogopslag</h2><p class="sleutel"><span><i class="nu"></i>Nu</span><span><i class="toen"></i>Een seizoen eerder</span></p><ul class="kracht">${alle.map(balk).join('')}</ul><p class="z">De beste renster op een onderdeel heeft 100. Achter de score staat haar plek op de ranglijst.</p></section>
<section class="b band licht"><h2>Het verloop van een seizoen</h2><p>Kies een onderdeel en een seizoen. De grijze lijn is het seizoen ervoor.</p>
<div id="verloop" hidden><div class="keus" id="vk" role="group" aria-label="Onderdeel"></div><div class="keus" id="vj" role="group" aria-label="Seizoen"></div><p class="uitkomst" id="vu" role="status"></p><p class="sleutel" id="vl"></p><div id="vg"></div><p class="z" id="vt"></p></div><noscript><p>Voor deze grafiek is JavaScript nodig. Hieronder staan alle seizoenen.</p></noscript></section>
<section class="b"><h2>Door de jaren heen</h2><p>De score aan het eind van elk seizoen, met daaronder haar plek.</p><div class="onderdelen">${alle.map(kaart).join('')}</div>
<details class="vraag"><summary>Alle cijfers in een tabel</summary>${tabel(alle.filter(x => x.k !== 'cross'), 'Weg')}${tabel(alle.filter(x => x.k === 'cross'), 'Veld')}</details>
<details class="vraag"><summary>Zo lees je deze cijfers</summary><p>De score komt uit dezelfde berekening als de ranglijst. Uitslagen van de laatste vier jaar tellen mee, en een uitslag van een jaar geleden nog half. Eén goede of slechte koers verandert de score dus niet meteen.</p><p>De beste renster op een onderdeel krijgt 100 en de rest wordt met haar vergeleken. Een score kan daardoor ook zakken omdat een ander beter werd. Kijk daarom ook naar de plek.</p><p>Een streepje betekent dat iemand op dat onderdeel te weinig koersen reed. Kasseien, tijdrijden en rondes steunen op weinig koersen en schommelen meer.</p></details>
<p class="z">Weg bijgewerkt tot en met ${datum(V.tot)}, veldrijden tot en met ${datum(V.totCross)}. Bron: UCI DataRide. Dit is een eigen berekening.</p>
<p class="buren">${[buur(lijst[i - 1], 'Vorige'), buur(lijst[i + 1], 'Volgende')].filter(Boolean).join('')}</p></section>`,
      `<script type="application/json" id="pd">${JSON.stringify(J).replace(/</g, '\\u003c')}</script><script src="/profiel.js"></script>`);
  }
  // Voor ranglijst.html: wie heeft een profiel, en waar
  writeFileSync('profielen.js', '// Gemaakt door maak-profielen.mjs. Niet met de hand aanpassen.\nvar PROFIEL = ' + JSON.stringify(Object.fromEntries(namen.filter(n => V.P[n].weg).map(n => [RANG.namen.indexOf(n), slug(n)]))) + ';\n');
  return namen.length;
}
