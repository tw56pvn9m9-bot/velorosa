// Maakt voorspellen.html: bezoekers kiezen hun eigen top 3, op de weg en in het veld. Wordt aangeroepen door maak-site.mjs.
// Een renster wegstrepen of een startlijst plakken: de browser verdeelt de kansen opnieuw over wie overblijft.
// Nagerekend met het hele model: dat scheelt hooguit 0,2 procentpunt.
// Alles wat iemand kiest, blijft op het eigen apparaat (localStorage).
const MEE = 150;   // zoveel rensters per koers, de rest telt als één groep
// koersen: [{ sleutel, naam, dag, datum, lijst (bool), v: [{ naam, sub, win, kaal }] }], klaar: [{ sleutel, naam, dag, datum, podium, onze }]
export function maakVoorspellen({ pagina, esc, koersen, klaar, vandaag }) {
  const N = [], ix = new Map(), nr = (n, sub) => { const k = n + '|' + sub; if (!ix.has(k)) { ix.set(k, N.length); N.push([n, sub]); } return ix.get(k); }, g = x => Math.round(x * 1e5);
  const R = koersen.filter(k => k.dag >= vandaag && k.v.length > 9).sort((a, b) => a.dag < b.dag ? -1 : 1).map(k => ({ s: k.sleutel, h: k.pad, n: k.naam, d: k.dag, t: k.datum, l: k.lijst ? 1 : 0, v: k.v.slice(0, MEE).map(r => k.v[0].kaal === undefined ? [nr(r.naam, r.sub), g(r.win)] : [nr(r.naam, r.sub), g(r.win), g(r.kaal)]) }));
  const json = x => JSON.stringify(x).replace(/</g, '\\u003c');
  pagina('voorspellen.html', '', 'Zelf voorspellen: kies jouw top 3 | De Koersvrouw', 'Wie wint volgens jou de volgende koers? Kies je eigen top 3, deel hem en kijk na de finish of je het beter deed dan wij.',
    `<div class="kop b"><h1>Zelf voorspellen</h1><p>Kies jouw top 3, deel hem en kijk na de finish of je het beter deed dan wij.</p><div class="filter"><select id="vk" aria-label="Koers">${R.map(k => `<option value="${esc(k.s)}">${esc(k.n)}, ${esc(k.t)}</option>`).join('')}</select></div></div>
<section class="b"><h2 id="vn"></h2><p class="z" id="vi"></p><ol class="plek" id="vp"></ol><p id="vz" role="status"></p><div id="vd" hidden><button class="knop" id="deel">Deel je top 3</button><button class="knop wit" id="tekst">Kopieer als tekst</button><p class="z" id="vm" role="status"></p></div></section>
<section class="b" style="padding-top:0"><h2>Wie kies je?</h2><p>Tik op een renster om haar te kiezen. De kans is die van ons.</p><div class="filter" style="margin-bottom:10px"><input id="vq" type="search" placeholder="Zoek een renster" aria-label="Zoek een renster" autocomplete="off"></div><div id="vl"></div><p id="vmeer"><button class="knop wit" id="meer">Toon meer rensters</button></p>
<div id="vw"></div>
<details class="vraag"><summary>Zelf een startlijst plakken</summary><p><label for="vs">Eén renster per regel. Rugnummers, landen en ploegen mogen erbij staan. Daarna krijgen alleen deze rensters nog een kans.</label></p><textarea id="vs"></textarea><button class="knop" id="vsok">Gebruik startlijst</button><button class="knop wit" id="vsweg" hidden>Verwijder startlijst</button><p class="z" id="vsi" role="status"></p></details></section>
<section class="b band licht"><h2>Jouw voorspellingen</h2><div id="vj"></div></section>
<section class="b tekst"><h2>Zo tellen de punten</h2><ul><li><b>5 punten</b> voor elke renster op precies de goede plek.</li><li><b>2 punten</b> voor elke renster die wel op het podium staat, maar op een andere plek.</li></ul><p>Je kunt dus hooguit 15 punten halen. Je mag je top 3 veranderen tot de dag van de koers voorbij is. De punten verschijnen hier zodra de uitslag van de UCI er is.</p>
<h2 class="ruim">Doe mee op Instagram</h2><p>Deel je top 3 vóór de start in je story en tag <a href="https://www.instagram.com/dekoersvrouw/">@dekoersvrouw</a>. Zo kan iedereen zien dat je er vooraf bij was.</p><p class="z">Je keuzes blijven op dit apparaat. Wij zien ze pas als je ze deelt. Op de weg kun je in de <a href="/app.html">rekenaar</a> ook zelf uitslagen invullen.</p></section>`,
    `<style>.plek{list-style:none;margin:12px 0;padding:0;display:grid;gap:8px;max-width:560px}.plek button{display:grid;grid-template-columns:42px minmax(0,1fr) auto;gap:12px;align-items:center;width:100%;min-height:60px;text-align:left;font:inherit;color:var(--ink);background:var(--bg);border:1.5px dashed var(--zacht);border-radius:8px;padding:8px 12px;cursor:pointer}.plek button.vol{background:var(--roze);color:#26101b;border:1.5px solid #26101b}.plek button:not(.vol){cursor:default}.plek .vol .z{color:#5c2440}
button.knop{font:600 16px/1.5 Barlow,system-ui,sans-serif;cursor:pointer}.knop.wit{background:var(--bg);color:var(--ink)!important;border-color:var(--lijn)}.vr{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;border-bottom:1px solid var(--lijn)}.vr .kiesr{display:grid;grid-template-columns:42px minmax(0,1fr) 54px;gap:12px;align-items:center;width:100%;text-align:left;background:none;border:0;padding:10px 0;color:inherit;font:inherit;cursor:pointer}.vr .rug.ja{background:var(--roze)}.weg,.terug{font:600 14px Barlow,system-ui,sans-serif;min-height:44px;padding:6px 10px;border-radius:6px;border:1.5px solid var(--lijn);background:var(--bg);color:var(--ink);cursor:pointer}.terug{margin:4px 6px 4px 0}
#vs{width:100%;min-height:120px;font:inherit;font-size:16px;border-radius:6px;border:1.5px solid var(--lijn);background:var(--bg);color:var(--ink);padding:10px}.vj{border-bottom:1px solid var(--lijn);padding:12px 0}.vj .k{font-size:24px}.band .vj a:not(.knop){color:inherit}</style>
<script>{const N=${json(N)},R=${json(R)},U=${json(klaar.map(k => ({ s: k.sleutel, h: k.pad, n: k.naam, t: k.datum, p: k.podium, o: k.onze })))},V=${json(vandaag)};
const T={leeg:'Nog geen keuze',
eerst:'Kies hieronder drie rensters.',
nog:'Nog {n} te gaan.',
kans:'Jouw winnares heeft bij ons {p} kans.',
zelfde:'Je kiest dezelfde winnares als wij.',
favoriet:'Onze favoriet is {r}, met {p}.',
lijst:'Alleen rensters van de startlijst staan erbij.',
geen:'De startlijst is nog niet bekend. Er kunnen rensters bij staan die niet meedoen.',
pagina:'Bekijk de koers',
start:'Start niet',
uitleg:'Weggestreept, tik om terug te zetten:',
niemand:'Niemand gevonden.',
mijn:'Mijn top 3',
jij:'En wie kies jij?',
op:'Doe mee op',
klaar:'De tekst is gekopieerd.',
bewaard:'Je kaart is gedownload.',
mis:'Dit lukte niet. Maak anders een schermafbeelding.',
herkend:'{n} rensters herkend. Alleen zij krijgen nu een kans.',
tewein:'Te weinig namen herkend. Zet voor- en achternaam van één renster op elke regel.',
niets:'Je hebt nog niets voorspeld.',
wacht:'De uitslag is er nog niet.',
punten:'{a} punten',
punt:'1 punt',
wij:'Wij haalden er {a}.',
beter:'Jij deed het beter dan wij!',
totaal:'Samen: {a} voor jou, {b} voor ons.',
podium:'Uitslag:',
jouw:'Jouw top 3:'};
const $=i=>document.getElementById(i),e=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt()+';'),z=(t,o)=>t.replace(/\\{(\\w)\\}/g,(_,k)=>o[k]),pct=x=>x>0&&x<.01?'<1%':Math.round(x*100)+'%',EN=location.pathname.startsWith('/en/')?'/en/':'/',vl=s=>s.replace(/ł/gi,'l').replace(/ø/gi,'o').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase();
let S={t:{},w:{},a:{}};try{S={...S,...JSON.parse(localStorage.koersvrouwTop3||'{}')}}catch{}
const bewaar=()=>{try{localStorage.koersvrouwTop3=JSON.stringify(S)}catch{}};let k=null,toon=15,blob=null,beurt=0;
// Kansen van nu: zonder wie is weggestreept, en met alleen de geplakte startlijst als die er is
const kansen=()=>{const w=new Set(S.w[k.s]||[]),a=S.a[k.s]&&new Set(S.a[k.s]),al=k.v.map(([i,x,b])=>({n:N[i][0],z:N[i][1],x:a&&b!==undefined?b:x})),l=al.filter(r=>!w.has(r.n)&&(!a||a.has(r.n))),bed=al.reduce((s,r)=>s+r.x,0),rest=a?0:Math.max(0,1e5-bed),som=l.reduce((s,r)=>s+r.x,0)+rest;return l.map(r=>({...r,p:som?r.x/som:0})).sort((p,q)=>q.p-p.p)};
const mijn=()=>{const t=S.t[k.s];return t?t.r:[]};
function zet(r){if(r.length)S.t[k.s]={n:k.n,t:k.t,h:k.h,r};else delete S.t[k.s];bewaar();teken()}
function teken(){const l=kansen(),m=mijn(),P=new Map(l.map(r=>[r.n,r]));
$('vn').textContent=k.n;$('vi').innerHTML=e(k.t)+'. '+e(k.l||S.a[k.s]?T.lijst:T.geen)+' <a href="'+EN+k.h+'">'+T.pagina+'</a>';
$('vp').innerHTML=[0,1,2].map(i=>{const r=m[i];return '<li><button type="button" data-uit="'+i+'"'+(r?' class="vol"':' disabled')+'><span class="rug k">'+(i+1)+'</span><span class="naam">'+(r?e(r):'<span class="z">'+T.leeg+'</span>')+'</span>'+(r?'<span class="z">'+(P.has(r)?pct(P.get(r).p):'')+' ✕</span>':'')+'</button></li>'}).join('');
const f=l[0];$('vz').textContent=!m.length?T.eerst:m.length<3?z(T.nog,{n:3-m.length}):(P.has(m[0])?z(T.kans,{p:pct(P.get(m[0]).p)})+' ':'')+(f&&f.n===m[0]?T.zelfde:f?z(T.favoriet,{r:f.n,p:pct(f.p)}):'');
$('vd').hidden=m.length<3;$('vm').textContent='';
const q=vl($('vq').value.trim()),g=q?l.filter(r=>vl(r.n).includes(q)):l,mx=l[0]?l[0].p:1;
$('vl').innerHTML=g.slice(0,q?20:toon).map(r=>{const i=m.indexOf(r.n);return '<div class="vr"><button type="button" class="kiesr" data-kies="'+e(r.n)+'" aria-pressed="'+(i>=0)+'"><span class="rug k'+(i>=0?' ja':'')+'">'+(i>=0?i+1:'+')+'</span><span><span class="naam">'+e(r.n)+'</span><span class="z sub">'+e(r.z)+'</span><span class="balk"><i style="width:'+(r.p/mx*100).toFixed(1)+'%"></i></span></span><span class="pct k">'+pct(r.p)+'</span></button><button type="button" class="weg" data-weg="'+e(r.n)+'">'+T.start+'</button></div>'}).join('')||'<p>'+T.niemand+'</p>';
$('vmeer').hidden=!!q||g.length<=toon;const w=S.w[k.s]||[];$('vw').innerHTML=w.length?'<p>'+T.uitleg+'</p>'+w.map(n=>'<button type="button" class="terug" data-terug="'+e(n)+'">'+e(n)+' ↩</button>').join(''):'';
$('vsweg').hidden=!S.a[k.s];$('vsi').textContent=S.a[k.s]?z(T.herkend,{n:S.a[k.s].length}):'';blob=null;if(m.length===3)kaart()}
const score=(r,p)=>r.reduce((s,n,i)=>s+(p[i]===n?5:p.includes(n)?2:0),0),pt=n=>n===1?T.punt:z(T.punten,{a:n});
function oud(){let a=0,b=0,c=0;const X=Object.entries(S.t).filter(([,t])=>t.r.length===3).reverse().map(([s,t])=>{const u=U.find(x=>x.s===s)||t.u;if(u&&!t.u){t.u={p:u.p,o:u.o};bewaar()}let h='<p class="z">'+T.wacht+'</p>';if(u){const j=score(t.r,u.p),o=score(u.o,u.p);a+=j;b+=o;c++;h='<p><b>'+pt(j)+'.</b> '+z(T.wij,{a:o})+(j>o?' '+T.beter:'')+'</p><p class="z">'+T.podium+' '+u.p.map(e).join(', ')+'.</p>'}return '<div class="vj"><div class="k"><a href="'+EN+t.h+'">'+e(t.n)+'</a></div><p>'+T.jouw+' '+t.r.map(e).join(', ')+'.</p>'+h+'</div>'});$('vj').innerHTML=(c>1?'<p class="uitkomst">'+z(T.totaal,{a,b})+'</p>':'')+(X.join('')||'<p>'+T.niets+'</p>')}
// De kaart om te delen, 1080 bij 1920 voor een story
async function kaart(){const mij=++beurt,m=mijn(),c=document.createElement('canvas'),x=c.getContext('2d');c.width=1080;c.height=1920;try{await Promise.all(['700 100px "Barlow Condensed"','600 50px Barlow','400 50px Barlow'].map(f=>document.fonts.load(f,'Aé')))}catch{}
const pas=(t,g,w,s)=>{do x.font=s+' '+g+'px "Barlow Condensed"';while(x.measureText(t).width>w&&(g-=4)>40);return g};
x.fillStyle='#f8a5c2';x.fillRect(0,0,1080,1920);x.fillStyle='#26101b';x.beginPath();x.moveTo(0,1560);for(const[a,b]of[[160,1535],[350,1390],[480,1500],[590,1475],[745,1330],[860,1460],[930,1435],[1080,1300],[1080,1920],[0,1920]])x.lineTo(a,b);x.fill();
x.font='600 44px Barlow';x.fillText(k.t,84,300);pas(T.mijn,210,900,'700');x.fillText(T.mijn,78,480);pas(k.n,92,912,'700');x.fillText(k.n,82,612);
m.forEach((n,i)=>{const y=690+i*168;x.fillStyle='#fff';x.strokeStyle='#26101b';x.lineWidth=7;x.beginPath();x.roundRect(86,y,122,122,12);x.fill();x.stroke();x.fillStyle='#26101b';x.textAlign='center';x.font='700 92px "Barlow Condensed"';x.fillText(i+1,147,y+93);x.textAlign='left';pas(n,88,750,'700');x.fillText(n,244,y+90)});
x.font='600 50px Barlow';x.fillText(T.jij,84,1262);x.fillStyle='#f8a5c2';x.font='600 44px Barlow';x.fillText(T.op+' www.koersvrouw.nl',84,1640);x.strokeStyle='#f8a5c2';x.lineWidth=12;x.save();x.translate(84,1690);x.scale(1.5,1.5);x.lineWidth=8.5;x.beginPath();[[6,34],[13,34],[23,22],[30,29],[43,10],[51,34],[58,34]].forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b));x.stroke();x.beginPath();x.moveTo(6,51);x.lineTo(58,51);x.stroke();x.restore();x.font='700 84px "Barlow Condensed"';x.fillText('De Koersvrouw',200,1768);
const b=await new Promise(r=>c.toBlob(r,'image/png'));if(mij===beurt)blob=b}
const regel=()=>T.mijn+' '+k.n+':\\n'+mijn().map((n,i)=>(i+1)+'. '+n).join('\\n')+'\\n\\n'+T.jij+' www.koersvrouw.nl/voorspellen.html\\n@dekoersvrouw';
$('deel').onclick=async()=>{if(!blob)await kaart();const f=new File([blob],'mijn-top-3.png',{type:'image/png'});try{if(navigator.canShare&&navigator.canShare({files:[f]}))await navigator.share({files:[f]});else{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9e3);$('vm').textContent=T.bewaard}}catch(x){if(x.name!=='AbortError')$('vm').textContent=T.mis}};
$('tekst').onclick=async()=>{try{await navigator.clipboard.writeText(regel());$('vm').textContent=T.klaar}catch{$('vm').textContent=T.mis}};
document.querySelector('main').addEventListener('click',v=>{const b=v.target.closest('[data-kies],[data-weg],[data-terug],[data-uit]');if(!b)return;const d=b.dataset,m=[...mijn()];if(d.uit!==undefined){m.splice(+d.uit,1);zet(m)}else if(d.kies!==undefined){const i=m.indexOf(d.kies);if(i>=0)m.splice(i,1);else if(m.length<3)m.push(d.kies);else m[2]=d.kies;zet(m)}else if(d.weg!==undefined){S.w[k.s]=[...(S.w[k.s]||[]),d.weg];zet(m.filter(n=>n!==d.weg))}else{S.w[k.s]=S.w[k.s].filter(n=>n!==d.terug);bewaar();teken()}oud()});
$('vq').oninput=teken;$('meer').onclick=()=>{toon+=25;teken()};
$('vsok').onclick=()=>{const L=$('vs').value.split(/[\\n;]+/).map(r=>vl(r).split(/[^a-z]+/).filter(Boolean)).filter(r=>r.length>1),uit=k.v.map(([i])=>N[i][0]).filter(n=>{const[a,...b]=vl(n).split(/[^a-z]+/).filter(Boolean);return b.length&&L.some(r=>b.every(x=>r.includes(x))&&r.some(x=>!b.includes(x)&&x.startsWith(a.slice(0,2))))});if(uit.length<5){$('vsi').textContent=T.tewein;return}S.a[k.s]=uit;zet(mijn().filter(n=>uit.includes(n)));oud()};
$('vsweg').onclick=()=>{delete S.a[k.s];$('vs').value='';bewaar();teken()};
const kies=s=>{k=R.find(x=>x.s===s)||R[0];if(!k)return;$('vk').value=k.s;toon=15;$('vq').value='';teken()};
$('vk').onchange=()=>{history.replaceState(null,'','#'+$('vk').value);kies($('vk').value)};const uitHash=()=>kies(decodeURIComponent(location.hash.slice(1)));addEventListener('hashchange',uitHash);uitHash();oud()}</script>`);
  return R.length;
}
