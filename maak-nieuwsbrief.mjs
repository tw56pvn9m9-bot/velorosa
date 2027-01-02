// Maakt de concepten van de nieuwsbrief in nieuwsbrief/. Wordt aangeroepen door maak-site.mjs, alleen voor het Nederlands.
// Drie soorten: elke dinsdag een weekmail, de dag voor een WorldTour-koers en de dag erna. Zie "Nieuwsbrief" in README.md.
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
const DAG = 864e5, F = 'Barlow,Arial,Helvetica,sans-serif', C = "'Barlow Condensed','Arial Narrow',Arial,sans-serif", MAIL = 'mailto:ciao@koersvrouw.nl';
const WEEKDAG = 2; // dinsdag: op maandag vallen al de meeste mails van de dag na een koers

export function maak({ SITE, DATA, Model, Verslag, K, KALENDER, KP, AP, grootSet, cross, vandaag, etappes, starters, naam, plekNaam, isRonde, wanneer, weer, esc, dag, plus, pct, slug, TER, TYPE, KLAS }) {
  const lang = d => dag(d, { weekday: 'long', day: 'numeric', month: 'long' }), url = p => SITE + p.replace(/^\//, ''), tussen = (d, a, b) => d >= a && d <= b;
  // ---- Bouwstenen. Mailprogramma's kennen alleen tabellen en stijl per onderdeel ----
  const p = (t, s = '') => `<p style="margin:0 0 12px;font:400 16px/1.5 ${F};${s}">${t}</p>`, klein = t => p(t, 'font-size:14px');
  const h2 = (t, k = '#b3125c') => `<h2 style="margin:0 0 10px;font:700 24px/1.15 ${C};color:${k}">${t}</h2>`;
  const rij = (t, bg = '#ffffff', k = '#26101b', eigen) => `<tr${eigen ? ' data-rij' : ''}><td bgcolor="${bg}" style="background:${bg};color:${k};padding:22px 24px 12px">${t}</td></tr>`;
  const knop = (t, h) => `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 14px"><tr><td bgcolor="#26101b" style="background:#26101b;border-radius:4px"><a href="${url(h)}" style="display:inline-block;padding:13px 20px;font:600 16px/1.2 ${F};color:#f8a5c2;text-decoration:none">${t}</a></td></tr></table>`;
  const top = (boven, kop, onder, donker) => `<tr><td bgcolor="${donker ? '#26101b' : '#f8a5c2'}" style="background:${donker ? '#26101b' : '#f8a5c2'};color:${donker ? '#ffffff' : '#26101b'};padding:22px 24px 20px"><img src="${SITE}beeld/mail-${donker ? 'roze' : 'donker'}.png" width="200" height="50" alt="De Koersvrouw" style="display:block;border:0;margin:0 0 22px"><p style="margin:0 0 4px;font:600 15px/1.3 ${F}">${boven}</p><h1 style="margin:0;font:700 42px/1 ${C};color:${donker ? '#f8a5c2' : '#26101b'}">${esc(kop)}</h1><p style="margin:8px 0 0;font:400 16px/1.4 ${F}">${onder}</p></td></tr>`;
  const voet = rij(klein('<b>De Koersvrouw.</b> Kijkt vooruit. Pluist het uit.') + p('Je krijgt deze mail omdat je je hebt aangemeld. Kansen zijn een eigen berekening, geen gokadvies. Uitslagen: UCI DataRide.', 'font-size:13px') + p(`<a href="${MAIL}?subject=Afmelden%20nieuwsbrief" style="color:#b3125c">Afmelden</a> &nbsp; <a href="${SITE}uitleg.html#privacy" style="color:#b3125c">Privacy</a> &nbsp; <a href="${MAIL}" style="color:#b3125c">ciao@koersvrouw.nl</a>`, 'font-size:13px'), '#f4eef1');
  // Eigen tekst. Leeg gelaten? Dan valt het stuk met kop en al uit de mail
  const jij = (id, vraag, kop = '') => `<div data-jij="${id}">${kop && h2(kop)}<textarea rows="3" aria-label="${esc(vraag)}" placeholder="${esc('Jij schrijft: ' + vraag)}"></textarea></div>`;
  const regel = (t, sub, h) => `<p style="margin:0;padding:10px 0;border-top:1px solid #d9a3b8;font:400 15px/1.4 ${F}">${h ? `<a href="${url(h)}" style="color:#26101b;font-weight:600">${esc(t)}</a>` : `<b>${esc(t)}</b>`}<br>${sub}</p>`;
  const favoriet = (r, i) => `<tr><td width="48" valign="top" style="padding:12px 0;border-top:1px solid #e6d9df"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td width="34" height="34" align="center" style="border:2px solid #26101b;border-radius:3px;font:700 20px/30px ${C};color:#26101b">${i + 1}</td></tr></table></td><td valign="top" style="padding:12px 8px 12px 0;border-top:1px solid #e6d9df;color:#26101b;font:400 15px/1.4 ${F}"><b style="font:700 21px/1.1 ${C}">${esc(r.naam)}</b><br>${esc(r.waarom.slice(0, 2).map(w => `${w.plek === 1 ? 'won' : w.plek + 'e in'} ${plekNaam(w)} ${w.jaar}`).join(', ').replace(/^w/, 'W'))}.</td><td width="58" align="right" valign="top" style="padding:12px 0;border-top:1px solid #e6d9df;font:700 28px/1 ${C};color:#b3125c">${pct(r.win)}</td></tr>`;
  const tabel = t => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${t}</table>`;
  const bron = k => starters(k) ? 'We rekenen alleen met de rensters op de startlijst.' : 'De startlijst is nog niet bekend, dus een favoriet kan nog ontbreken.';
  const zonderTags = t => t.replace(/<[^>]+>/g, '').replace(/^Weer: /, '').trim();

  // ---- De drie mails ----
  function voor(k) {
    const n = naam(k.koers), R = isRonde(k), l = k.v.lijst.slice(0, 3), pc = DATA.parcours[k.koers], w = R ? '' : zonderTags(weer(k.koers, k.start, vandaag)), E = R ? etappes(k) : [];
    return { onderwerp: `${n}: drie namen om op te letten`, html: top('Vooraf', n, R ? wanneer(k) : lang(k.start)) + rij(jij('kijk', 'wat maakt deze koers leuk om te kijken? Eén of twee zinnen.'), undefined, undefined, 1)
      + rij(h2('Onze drie favorieten') + tabel(l.map(favoriet).join('')) + `<div style="height:10px"></div>` + klein(`Het percentage is de kans op ${R ? 'de eindzege' : 'winst'}. ${bron(k)}`) + knop('Bekijk alle kansen', KP(k.koers)))
      + rij(h2(R ? 'De etappes' : 'Het parcours', '#26101b') + (pc || !R ? p(esc(pc || TYPE[DATA.koersen[k.koers].type] + '.')) : '') + (w ? p(`<b>Het weer:</b> ${w}`) : '') + (E.length && E.every(e => e.bekend) ? E.map(e => regel(`Etappe ${e.nr}: ${e.route}`, `${lang(e.datum)}, ${TER[e.terrein].toLowerCase()}${e.km ? ', ' + String(e.km).replace('.', ',') + ' km' : ''}`)).join('') : E.length ? klein('De route kennen we nog niet helemaal.') : ''), '#fde3ec')
      + rij(jij('let', 'één renster die niemand noemt, en waarom.', 'Let ook op') + jij('tv', 'waar en hoe laat is de koers te zien? Kijk het na bij de zender.', 'Zo kijk je'), undefined, undefined, 1) + voet };
  }
  function na(k) {
    const u = k.uitslag, n = naam(k.koers), L = Verslag.lang(DATA, u), b = DATA.bijzonderheden.find(x => x.koers === u.koers && x.datum === u.datum), j = u.datum.slice(0, 4), R = Model.rapport(Model.terugtest(DATA, j, { doel: 'eind' })), i = L.favorieten.findIndex(f => f.r === u.podium[0]), d = L.delen[0], volg = K.find(x => x.start > k.eind);
    const wit = `border-top:1px solid #59404c;color:#ffffff`;
    return { onderwerp: `${n}: ${i === 0 ? 'onze favoriet won' : i > 0 ? 'de winnares stond in onze top 5' : 'we zaten ernaast'}`, html: top('Achteraf', n, wanneer(k), 1)
      + rij(p(`<b style="font:700 26px/1.15 ${C};color:#f8a5c2">${esc(u.podium[0])} won.</b>`) + p(esc(L.kern)) + p(esc(`${u.podium[1]} werd tweede, ${u.podium[2]} derde.`)), '#26101b', '#ffffff')
      + (L.favorieten.length ? rij(h2('Onze top 5 vooraf', '#f8a5c2') + tabel(L.favorieten.map(f => `<tr><td width="30" style="padding:9px 0;${wit};font:700 20px/1.2 ${C};color:#f8a5c2">${f.plek}</td><td style="padding:9px 8px 9px 0;${wit};font:400 16px/1.3 ${F}">${esc(f.r)}</td><td align="right" style="padding:9px 0;${wit};font:600 16px/1.3 ${F}">${esc(f.uitslag.replace(/^(\d+e)$/, 'werd $1'))}</td></tr>`).join('')) + '<div style="height:10px"></div>' + p('Achteraf nagerekend, met alleen uitslagen van vóór de koers.', 'font-size:14px;color:#e9d5dd'), '#26101b', '#ffffff') : '')
      + rij((b ? h2('Waarom het zo liep') + p(esc(b.tekst)) + p('Bron: ' + esc(b.bron), 'font-size:13px') : d ? h2(esc(d.kop)) + (d.zinnen.length ? p(esc(d.zinnen.join(' '))) : '') + d.punten.map(x => p(esc(x), 'margin:0 0 4px')).join('') + '<div style="height:10px"></div>' : '') + jij('les', 'wat namen we eruit mee? Geef het gewoon toe als we ernaast zaten.', 'Wat we eruit meenemen') + (grootSet.has(u) ? knop('Lees de hele analyse', AP(u)) : ''))
      + (R.n ? rij(h2(`Onze stand in ${j}`, '#26101b') + p(`Na ${R.n} WorldTour-${R.n === 1 ? 'koers' : 'koersen'} stond de winnares ${R.winnaar5} keer in onze top 5, waarvan ${R.winnaar1} keer bovenaan.`), '#fde3ec') : '')
      + (volg ? rij(p(`<b>De volgende WorldTour-koers:</b> ${esc(naam(volg.koers))}, ${isRonde(volg) ? wanneer(volg) : lang(volg.start)}.`)) : '') + voet };
  }
  function week(di) {
    const ma = plus(di, -1), zo = plus(di, 5), vma = plus(di, -8), vzo = plus(di, -2), kw = t => t ? esc(t) : '', fav = r => r ? `Favoriet: ${esc(r.naam)}, ${pct(r.win)}` : '', wan = (a, b) => b > a ? `${lang(a)} t/m ${lang(b)}` : lang(a);
    const uit = (koers, s, e) => koers && DATA.uitslagen.find(u => u.koers === koers && !u.etappe && !KLAS.has(u.niveau) && u.datum >= s && u.datum <= e);
    const weg = KALENDER.koersen.map(([s, e, n, kl, koers]) => ({ s, e, n, kl, u: uit(koers, s, e) })), op = l => l.sort((a, b) => a.s < b.s ? -1 : a.s > b.s ? 1 : 0).map(x => x.h).join('');
    const sub = (...t) => t.filter(Boolean).join('<br>'), blok = (k, l, leeg) => h2(k, '#26101b') + (l || p(leeg));
    const was = op([...K.filter(k => k.uitslag && tussen(k.eind, vma, vzo)).map(k => ({ s: k.eind, h: regel(naam(k.koers), sub(`${wan(k.start, k.eind)}, WorldTour`, esc(`${Verslag.maak(DATA, k.uitslag).verloop} ${Verslag.maak(DATA, k.uitslag).verwacht || ''}`.trim())), grootSet.has(k.uitslag) ? AP(k.uitslag) : KP(k.koers)) })),
      ...weg.filter(x => x.u && tussen(x.e, vma, vzo)).map(x => ({ s: x.e, h: regel(x.n, sub(`${wan(x.s, x.e)}, ${x.kl}`, esc(grootSet.has(x.u) ? Verslag.maak(DATA, x.u).verloop : `Gewonnen door ${x.u.podium[0]}.`)), grootSet.has(x.u) ? AP(x.u) : '') }))]);
    const komt = op([...K.filter(k => k.start <= zo && k.eind >= ma).map(k => ({ s: k.start, h: regel(naam(k.koers), sub(`${wan(k.start, k.eind)}, WorldTour`, k.uitslag ? `Gewonnen door ${esc(k.uitslag.podium[0])}` : fav(k.v.lijst[0])), KP(k.koers)) })),
      ...weg.filter(x => x.s <= zo && x.e >= ma).map(x => ({ s: x.s, h: regel(x.n, sub(`${wan(x.s, x.e)}, ${x.kl}`, x.u ? `Gewonnen door ${esc(x.u.podium[0])}` : '')) }))]);
    const cw = op(cross.uitslagen.filter(x => tussen(x.start, vma, vzo)).map(x => ({ s: x.start, h: regel(x.naam, sub(lang(x.start), x.tekst), x.pad) }))), ck = op([...cross.uitslagen.filter(x => tussen(x.start, ma, zo)).map(x => ({ s: x.start, h: regel(x.naam, sub(lang(x.start), x.tekst), x.pad) })), ...cross.agenda.filter(x => tussen(x.start, ma, zo)).map(x => ({ s: x.start, h: regel(x.naam, sub(wan(x.start, x.eind), x.fav ? fav(x.fav) : ''), x.pad) }))]);
    return { onderwerp: `Vrouwenkoersen: de week van ${dag(ma, { day: 'numeric', month: 'long' })}`, html: top('De week', 'Deze week in de koers', `${dag(ma, { day: 'numeric', month: 'long' })} t/m ${dag(zo, { day: 'numeric', month: 'long' })}`) + rij(jij('week', 'wat viel je op, of waar kijk je naar uit? Eén of twee zinnen.'), undefined, undefined, 1)
      + rij(blok('Deze week op de weg', komt, 'Er zijn deze week geen koersen op de weg.') + '<div style="height:14px"></div>' + knop('Hele koerskalender', '/koersen.html'), '#fde3ec') + (ck ? rij(blok('Deze week in het veld', ck), '#fde3ec') : '')
      + rij(h2('Afgelopen week op de weg') + (was || p('Er waren geen uitslagen op de weg.'))) + (cw ? rij(h2('Afgelopen week in het veld') + cw) : '') + rij(knop('Alle uitslagen en analyses', '/uitslagen.html')) + voet };
  }

  // ---- Planning: wat moet wanneer de deur uit? ----
  const plan = [], eind = K.at(-1).eind;
  for (const k of K) plan.push({ op: plus(k.start, -1), soort: 'vooraf', koers: k, titel: `Vooraf: ${naam(k.koers)}`, maak: () => k.v && k.v.lijst.length > 2 && voor(k) }, { op: plus(k.eind, 1), soort: 'achteraf', koers: k, titel: `Achteraf: ${naam(k.koers)}`, maak: () => k.uitslag && na(k) });
  for (let d = plus(vandaag, -3); d <= plus(eind, 9); d = plus(d, 1)) if (new Date(d + 'T12:00Z').getUTCDay() === WEEKDAG) plan.push({ op: d, soort: 'week', titel: 'Weekmail', maak: () => week(d) });
  plan.sort((a, b) => a.op < b.op ? -1 : a.op > b.op ? 1 : 0);
  // Klaar vanaf een dag van tevoren, de weekmail vanaf drie dagen. Een uitslag kan later komen, dus "achteraf" blijft langer staan
  const nu = plan.filter(x => Date.parse(x.op) - Date.parse(vandaag) <= (x.soort === 'week' ? 3 : 1) * DAG && Date.parse(vandaag) - Date.parse(x.op) <= (x.soort === 'achteraf' ? 3 : 1) * DAG);
  rmSync('nieuwsbrief', { recursive: true, force: true }); mkdirSync('nieuwsbrief');
  const schil = (titel, inhoud, script = '') => `<!DOCTYPE html>
<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><title>${esc(titel)}</title>
<link rel="icon" href="/icoon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/icon-180.png"><link rel="stylesheet" href="/app.css"><link rel="stylesheet" href="/site.css">
<style>.mail{max-width:600px;color-scheme:light}.mail textarea{display:block;width:100%;margin:0 0 12px;padding:10px 12px;background:#fff3b0;border:2px dashed #8a6d00;border-radius:0;color:#3d3000;font:400 16px/1.45 Barlow,Arial,sans-serif;resize:vertical}.mail textarea::placeholder{color:#3d3000;opacity:1}.mail a{overflow-wrap:anywhere}.mail table{font-size:16px}.mail table:not([width]){width:auto}.mail td[align=right]{text-align:right}.mail td[align=center]{text-align:center}.mail td{padding:0;border-bottom:0;hyphens:manual;white-space:normal!important}.doe{display:flex;flex-wrap:wrap;gap:10px;margin:14px 0}.doe button{margin:0;cursor:pointer;font-family:inherit}#meld{min-height:1.5em;font-weight:600}</style></head><body class="site"><main>${inhoud}</main>${script}</body></html>
`;
  const klaar = [];
  for (const x of nu) {
    const m = x.maak(); if (!m) { x.wacht = true; continue; }
    x.pad = `nieuwsbrief/${x.op}-${x.soort}${x.koers ? '-' + slug(naam(x.koers.koers)) : ''}.html`; klaar.push(x);
    writeFileSync(x.pad, schil(`${x.titel} | Concept nieuwsbrief`, `<div class="kop b"><p class="pad"><a href="/nieuwsbrief/">Alle concepten</a></p><h1>${esc(x.titel)}</h1><p>Versturen op ${lang(x.op)}.</p></div><section class="b"><ol class="stap"><li>Vul de gele vakken in. Laat je er een leeg, dan valt dat stuk vanzelf weg.</li><li>Tik op "Kopieer onderwerp" en plak het in een nieuwe mail. Doe daarna hetzelfde met de mail zelf.</li><li>Zet je eigen adres bij Aan en alle abonnees bij <b>BCC</b>. Zo zien ze elkaars adres niet.</li></ol><p><b>Onderwerp:</b> <span id="ond">${esc(m.onderwerp)}</span></p><div class="doe"><button class="knop" id="ko">Kopieer onderwerp</button><button class="knop" id="km">Kopieer de mail</button></div><p id="meld" role="status"></p>
<div class="mail"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff" id="mail">${m.html}</table></div></section>`, `<script>
const $=i=>document.getElementById(i),sl=t=>'brief:'+location.pathname+':'+t.parentNode.dataset.jij,V=[...document.querySelectorAll('#mail textarea')],zeg=t=>{$('meld').textContent='';setTimeout(()=>$('meld').textContent=t,50)};
V.forEach(t=>{try{t.value=localStorage.getItem(sl(t))||''}catch{}t.oninput=()=>{try{localStorage.setItem(sl(t),t.value)}catch{}}});
// De mail zoals hij de deur uit gaat: ingevulde vakken als gewone tekst, lege vakken weg
function af(){const m=$('mail').cloneNode(true);m.removeAttribute('id');m.querySelectorAll('[data-jij]').forEach(d=>{const t=V.find(v=>v.parentNode.dataset.jij===d.dataset.jij).value.trim();if(!t)return d.remove();d.removeAttribute('data-jij');const p=document.createElement('p');p.style.cssText='margin:0 0 12px;font:400 16px/1.5 Barlow,Arial,Helvetica,sans-serif';t.split('\\n').forEach((r,i)=>{if(i)p.append(document.createElement('br'));p.append(r)});d.querySelector('textarea').replaceWith(p)});m.querySelectorAll('[data-rij]').forEach(r=>r.textContent.trim()?r.removeAttribute('data-rij'):r.remove());return m}
$('ko').onclick=()=>navigator.clipboard.writeText($('ond').textContent).then(()=>zeg('Onderwerp gekopieerd.'),()=>zeg('Kopiëren lukte niet. Houd het onderwerp ingedrukt en kopieer het zelf.'));
$('km').onclick=async()=>{const m=af(),h=document.createElement('div');h.style.cssText='position:absolute;left:-9999px;width:600px';h.append(m);document.body.append(h);const tekst=h.innerText;h.remove();const leeg=V.filter(v=>!v.value.trim()).length;
try{await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([m.outerHTML],{type:'text/html'}),'text/plain':new Blob([tekst],{type:'text/plain'})})]);zeg('Mail gekopieerd.'+(leeg?' '+(leeg===1?'1 leeg vak is':leeg+' lege vakken zijn')+' weggelaten.':''))}catch{zeg('Kopiëren lukte niet. Probeer het in Safari.')}};
</script>`));
  }
  const kortL = (l, f) => `<ul class="lijst">${l.map(f).join('')}</ul>`, later = plan.filter(x => x.op > vandaag && !x.pad);
  writeFileSync('nieuwsbrief/index.html', schil('Concepten nieuwsbrief | De Koersvrouw', `<div class="kop b"><p class="pad"><a href="/">De Koersvrouw</a></p><h1>Nieuwsbrief</h1><p>Hier staan de concepten klaar. Ze worden een paar keer per dag bijgewerkt.</p></div><section class="b"><h2>Nu klaar</h2>${klaar.length ? kortL(klaar, x => `<li><a href="/${x.pad}"><span class="z">${dag(x.op, { day: 'numeric', month: 'short' })}</span><span><b>${esc(x.titel)}</b><span class="z sub">${x.op === vandaag ? 'Vandaag versturen' : x.op < vandaag ? 'Had al weg gekund' : 'Versturen op ' + lang(x.op)}</span></span></a></li>`) : '<p>Er is nu niets te versturen.</p>'}${nu.filter(x => x.wacht && x.op <= vandaag).map(x => `<p>${esc(x.titel)}: we wachten nog op de uitslag.</p>`).join('')}<h2 class="ruim">Planning</h2>${kortL(later, x => `<li><div class="leeg"><span class="z">${dag(x.op, { weekday: 'short', day: 'numeric', month: 'short' })}</span><b>${esc(x.titel)}</b></div></li>`)}</section>`));
  // Voor de melding in .github/workflows/uitslagen.yml
  writeFileSync('nieuwsbrief/melden.json', JSON.stringify(klaar.filter(x => x.op <= vandaag).map(x => ({ titel: `${x.titel} (${dag(x.op, { day: 'numeric', month: 'long', year: 'numeric' })})`, url: url(x.pad) })), null, 1) + '\n');
  return klaar.length;
}
