// Parcoursscore: hoe goed past een renster bij een koers of etappe? Mengt haar scores uit de ranglijst.
// mix: [[onderdeel, gewicht], ...], gewichten samen 1. Afgesteld op 2022 t/m 2025, zie CLAUDE.md.
const Passend = (() => {
  const DEEL = { kassei: "kassei", tijdrit: "tijdrit", klim: "klim" };
  // Een eendagskoers volgens de vijf cijfers in DATA.profiel, een ronde half eindklassement en half terrein
  function koers(profiel, ronde, type) {
    if (ronde) return [["ronde", .5], [type === "sprint" ? "sprint" : type === "heuvel" ? "heuvel" : "klim", .5]];
    const [s, k, g, h, b] = profiel, w = [["sprint", s], ["kassei", k], ["heuvel", Math.max(g, h)], ["klim", b]], t = w.reduce((a, x) => a + x[1], 0);
    return w.filter(x => x[1]).map(([d, x]) => [d, +(x / t).toFixed(2)]).sort((a, b) => b[1] - a[1]);
  }
  // hm = hoogtemeters per km, 0 als dat onbekend is
  function etappe(terrein, hm) {
    if (terrein === "ploegentijdrit") return null;
    if (terrein === "sprint") return [["vlak", .5], ["sprint", .5]];
    if (terrein === "heuvel") { const k = hm ? Math.min(.5, Math.max(.1, (hm - 10) / 25)) : .2; return [["heuvel", +(1 - k).toFixed(2)], ["klim", +k.toFixed(2)]]; }
    if (terrein === "tijdrit" && hm > 25) return [["tijdrit", .5], ["klim", .5]];   // klimtijdrit
    return [[DEEL[terrein] || "alg", 1]];
  }
  // Iedereen op volgorde. Zonder score op een onderdeel telt 60% van de algemene score.
  function lijst(R, jaar, mix) {
    const w = mix.map(([d, g]) => [R.delen.indexOf(d) + 1, g]), l = (R.standen[jaar] || []).map(r => ({ r, s: w.reduce((a, [k, g]) => a + g * (r[k] < 0 ? .6 * r[1] : r[k]), 0) })).sort((a, b) => b.s - a.s), m = l.length ? l[0].s : 1;
    return l.map(x => ({ r: x.r, s: x.s / m * 100 }));
  }
  return { koers, etappe, lijst };
})();
if (typeof module !== "undefined") module.exports = Passend;
