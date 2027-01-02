// Zoekt een naam van een startlijst op tussen de namen in onze uitslagen. Elke bron schrijft ze net anders.
const plat = s => s.replace(/[łŁ]/g, 'l').replace(/[øØ]/g, 'o').replace(/[æÆ]/g, 'ae').replace(/[ßẞ]/g, 'ss').replace(/[đĐ]/g, 'd').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const woorden = s => plat(s).split(/[^a-z]+/).filter(Boolean);
// bekend = Map van naam naar hoe vaak ze startte. De zoekfunctie krijgt één of meer schrijfwijzen, met de voornaam voorop
export function zoeker(bekend) {
  const opSleutel = new Map(), opWoord = new Map();
  for (const [n, x] of bekend) {
    const b = { n, x, w: woorden(n) }, s = [...b.w].sort().join(' '); if (!opSleutel.has(s) || opSleutel.get(s).x < x) opSleutel.set(s, b);
    for (const w of new Set(b.w)) { if (!opWoord.has(w)) opWoord.set(w, []); opWoord.get(w).push(b); }
  }
  return schrijfwijzen => {
    const vormen = schrijfwijzen.map(woorden).filter(w => w.length > 1);
    for (const w of vormen) { const b = opSleutel.get([...w].sort().join(' ')); if (b) return b.n; }
    for (const w of vormen) {
      const [v, ...a] = w, kan = [...new Set(a.flatMap(x => opWoord.get(x) || []))].map(b => ({ b, gelijk: w.filter(x => b.w.includes(x)).length, kort: Math.min(w.length, b.w.length) }))
        .filter(({ b, gelijk, kort }) => gelijk === kort || (a.every(x => b.w.includes(x)) && (b.w[0].slice(0, 3) === v.slice(0, 3) || a.length > 1))).filter(x => x.b.w[0][0] === v[0] || x.gelijk === x.kort || a.length > 1).sort((p, q) => q.gelijk - p.gelijk || q.b.x - p.b.x);
      if (kan.length) return kan[0].b.n;
    }
    return null;
  };
}
