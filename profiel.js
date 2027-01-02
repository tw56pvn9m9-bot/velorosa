// De lijngrafiek op een profielpagina: het verloop van één seizoen, met het seizoen ervoor in grijs.
// De teksten en cijfers staan in de pagina zelf (#pd), zodat dit bestand voor elke taal gelijk is.
{
  const $ = i => document.getElementById(i), P = JSON.parse($('pd').textContent), T = P.t, taal = document.documentElement.lang, vul = (t, o) => t.replace(/\{(\w)\}/g, (_, k) => o[k]), R = Math.round;
  let deel = Object.keys(P.n)[0], jaar = 0, gekozen = -1;
  const isX = () => deel === 'cross', sz = j => isX() ? j - 1 + '/' + String(j).slice(2) : String(j), naam = (m, lang) => m === 0 ? T.start : new Date(Date.UTC(2020, (isX() ? 7 : -1) + m, 15)).toLocaleDateString(taal, { month: lang ? 'long' : 'short', timeZone: 'UTC' }).replace('.', '');
  const reeks = j => P.r[deel][j] || [], jaren = () => Object.keys(P.r[deel]).map(Number).filter(j => reeks(j).filter(Boolean).length > 1 && j > (isX() ? 2022 : 2020)).sort((a, b) => b - a);
  const punten = n => n === 1 ? T.punt : vul(T.punten, { n });
  function knoppen() {
    $('vk').innerHTML = Object.entries(P.n).filter(([k]) => { const o = deel; deel = k; const n = jaren().length; deel = o; return n; }).map(([k, n]) => `<button type="button" data-k="${k}" aria-pressed="${k === deel}">${n}</button>`).join('');
    $('vj').innerHTML = jaren().map(j => `<button type="button" data-j="${j}" aria-pressed="${j === jaar}">${sz(j)}</button>`).join('');
  }
  function teken() {
    const a = reeks(jaar), o = reeks(jaar - 1), N = isX() ? 6 : 12, B = $('vg').clientWidth, H = B < 500 ? 230 : 280, li = 30, re = 42, bo = 16, on = 26;
    const alle = [...a, ...o].filter(Boolean).map(x => x[0]); let lo = Math.floor((Math.min(...alle) - 3) / 10) * 10, hi = Math.ceil((Math.max(...alle) + 3) / 10) * 10; while (hi - lo < 30) { if (hi < 100) hi += 10; if (hi - lo < 30 && lo > 0) lo -= 10; } lo = Math.max(0, lo); hi = Math.min(100, hi);
    const X = m => li + (B - li - re) * m / N, Y = v => bo + (H - bo - on) * (1 - (v - lo) / (hi - lo)), stap = hi - lo > 50 ? 20 : 10;
    const pad = r => { let s = '', vrij = true; r.forEach((p, m) => { if (!p) { vrij = true; return; } s += (vrij ? 'M' : 'L') + X(m).toFixed(1) + ' ' + Y(p[0]).toFixed(1); vrij = false; }); return s; };
    const eerst = a.findIndex(Boolean), laatst = a.reduce((l, p, m) => p ? m : l, -1), e = a[eerst], l = a[laatst], ve = o.reduce((q, p, m) => p ? m : q, -1); let s = '';
    for (let v = Math.ceil(lo / stap) * stap; v <= hi; v += stap) s += `<line x1="${li}" x2="${B - re}" y1="${Y(v)}" y2="${Y(v)}" class="as"/><text x="${li - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
    const om = B < 500 && !isX() ? 2 : 1; for (let m = 0; m <= N; m += m ? om : om === 2 ? 2 : 1) if (m) s += `<text x="${X(m)}" y="${H - 6}" text-anchor="middle">${naam(m)}</text>`;
    s += `<path d="${pad(o)}" class="oud"/><path d="${pad(a)}" class="lijn"/>`;
    if (ve >= 0 && ve !== laatst) s += `<circle cx="${X(ve)}" cy="${Y(o[ve][0])}" r="4" class="oudpunt"/>`;
    s += `<circle cx="${X(eerst)}" cy="${Y(e[0])}" r="5" class="punt"/><circle cx="${X(laatst)}" cy="${Y(l[0])}" r="6" class="punt"/><text x="${X(laatst) + 10}" y="${Y(l[0]) + 6}" class="groot">${R(l[0])}</text><g id="vh" hidden><line y1="${bo}" y2="${H - on}" class="haar"/><circle r="5" class="punt"/><circle r="4" class="oudpunt"/></g>`;
    $('vg').innerHTML = `<svg width="${B}" height="${H}" viewBox="0 0 ${B} ${H}" tabindex="0" role="img" aria-label="${T.beschrijf}">${s}</svg><div id="vtip" class="tip" hidden></div>`;
    const d = R(l[0]) - R(e[0]), w = d > 0 ? vul(T.beter, { n: punten(d) }) : d < 0 ? vul(T.minder, { n: punten(-d) }) : T.gelijk;
    $('vu').innerHTML = laatst > eerst ? `<span class="pijl ${d > 0 ? 'op' : d < 0 ? 'af' : ''}">${d > 0 ? '▲' : d < 0 ? '▼' : '='}</span> ${vul(T.van, { a: R(e[0]), b: R(l[0]), d: w })}${eerst ? ' ' + vul(T.sinds, { m: naam(eerst, 1) }) : ''}` : T.een;
    $('vl').innerHTML = `<span><i class="streep"></i>${sz(jaar)}</span>${o.some(Boolean) ? `<span><i class="streep grijs"></i>${sz(jaar - 1)}</span>` : ''}`; $('vt').textContent = T.as + (a.every(p => !p || p[0] === 100) ? ' ' + T.top : '');
    const svg = $('vg').firstChild, tip = $('vtip'), g = $('vh');
    const wijs = m => { const p = a[m], q = o[m]; gekozen = m; if (!p && !q) { tip.hidden = true; g.setAttribute('hidden', ''); return; }
      g.removeAttribute('hidden'); const [h, c1, c2] = g.children; h.setAttribute('x1', X(m)); h.setAttribute('x2', X(m)); [[c1, p], [c2, q]].forEach(([c, v]) => { c.style.display = v ? '' : 'none'; if (v) { c.setAttribute('cx', X(m)); c.setAttribute('cy', Y(v[0])); } });
      const r = (k, j, v) => `<span><i class="streep ${k}"></i>${sz(j)} <b>${v ? R(v[0]) : '–'}</b> ${v ? vul(T.plek, { p: v[1] }) : T.geen}</span>`;
      tip.innerHTML = `<b>${naam(m, 1)}</b>${r('', jaar, p)}${o.some(Boolean) ? r('grijs', jaar - 1, q) : ''}`; tip.hidden = false; const b = tip.offsetWidth; tip.style.left = Math.max(0, Math.min(B - b, X(m) > B / 2 ? X(m) - b - 12 : X(m) + 12)) + 'px'; };
    const bij = ev => wijs(Math.max(0, Math.min(N, R((ev.clientX - svg.getBoundingClientRect().left - li) / (B - li - re) * N))));
    svg.onpointermove = svg.onpointerdown = bij; svg.onpointerleave = ev => { if (ev.pointerType === 'mouse') { tip.hidden = true; g.setAttribute('hidden', ''); } }; svg.onblur = () => { tip.hidden = true; g.setAttribute('hidden', ''); };
    svg.onkeydown = ev => { const s = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (!s) return; ev.preventDefault(); wijs(Math.max(0, Math.min(N, gekozen < 0 ? laatst : gekozen + s))); };
  }
  const kies = (k, j) => { deel = k; const L = jaren(); if (!L.length) return; jaar = L.includes(j) ? j : L[0]; gekozen = -1; knoppen(); teken(); };
  const begin = Object.keys(P.n).find(k => { deel = k; return jaren().length; });
  if (begin) {
    $('verloop').hidden = false; kies(begin, 0);
    $('vk').onclick = e => { const b = e.target.closest('button'); if (b) { const was = deel === 'cross', k = b.dataset.k; kies(k, was === (k === 'cross') ? jaar : 0); $('vk').querySelector('[aria-pressed=true]').focus({ preventScroll: true }); } };
    $('vj').onclick = e => { const b = e.target.closest('button'); if (b) { kies(deel, +b.dataset.j); $('vj').querySelector('[aria-pressed=true]').focus({ preventScroll: true }); } };
    let br = innerWidth; addEventListener('resize', () => { if (innerWidth !== br) { br = innerWidth; teken(); } });
  } else $('verloop').closest('section').hidden = true;
}
