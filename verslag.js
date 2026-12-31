// Schrijft van een analyse (Model.analyse) een samenvatting in gewone zinnen. Alleen wat uit de gegevens blijkt.
const Verslag = (() => {
  const tijd = s => s >= 3600 ? Math.floor(s / 3600) + " uur en " + Math.round(s % 3600 / 60) + " minuten" : s >= 60 ? Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") : s + (s === 1 ? " seconde" : " seconden");
  const en = l => l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " en " + l[l.length - 1];
  const pct = x => x < .01 ? "minder dan 1%" : Math.round(x * 100) + "%";
  function maak(data, u) {
    const a = Model.analyse(data, u), w = u.podium[0], ronde = u.start !== u.datum && !u.etappe, t = u.tijden, fin = u.starters ? (t ? t.length : u.starters.length) : u.podium.length;
    const plek = new Map((u.starters || u.podium).slice(0, fin).map((r, i) => [r, i + 1])), z = {}, uitval = new Set(a.uitval);
    // Verloop
    const gat = t && t.length > 1 ? t[1] : 0;
    if (ronde || u.type === "tijdrit") z.verloop = w + (ronde ? " won het eindklassement" : " won de tijdrit") + (gat ? " met " + tijd(gat) + " voorsprong op " + u.podium[1] : "") + ".";
    else if (a.groep === 1) z.verloop = `${w} kwam alleen aan, ${tijd(gat)} voor ${u.podium[1]}.`;
    else if (a.groep === 2) z.verloop = `${w} won de sprint met twee van ${u.podium[1]}. ${u.podium[2]} werd derde${t[2] ? " op " + tijd(t[2]) : ""}.`;
    else if (a.groep) z.verloop = `${w} won uit een groep van ${a.groep} rensters die samen aankwamen, voor ${en(u.podium.slice(1, 3))}.`;
    else z.verloop = `${w} won, voor ${en(u.podium.slice(1, 3))}.`;
    // Tegenover de verwachting
    const e = a.verwacht.get(w), top = [...a.kans.keys()][0], k = a.kans.get(w);
    z.verwacht = e === 1 ? `Ze was vooraf ook de topfavoriet, met ${pct(k)} kans.` : (e && e <= 10 ? `Ze stond vooraf op plek ${e}, met ${pct(k || 0)} kans.` : `Een verrassing: ${e ? "vooraf stond ze pas op plek " + e : "het model had haar niet in beeld"}.`)
      + (top ? ` Topfavoriet ${top} ${uitval.has(top) ? "haalde de finish niet" : plek.has(top) ? "werd " + plek.get(top) + "e" : "staat niet in de ingevulde uitslag"}.` : "");
    // Mee- en tegenvallers
    const s = [...a.score].filter(([r]) => r !== w), pl = r => `${r} (${plek.get(r)}e, verwacht ${a.verwacht.get(r)}e)`;
    const op = s.filter(([r, x]) => x > .5 && plek.get(r) <= 20).sort((p, q) => q[1] - p[1]).slice(0, 3).map(x => x[0]), neer = s.filter(([r, x]) => x < -.7 && a.verwacht.get(r) <= 10).sort((p, q) => p[1] - q[1]).slice(0, 3).map(x => x[0]);
    if (op.length) z.beter = en(op.map(pl)) + ".";
    if (neer.length) z.minder = en(neer.map(pl)) + ".";
    const af = [...uitval].filter(r => a.verwacht.get(r) <= 10); if (af.length) z.uit = en(af) + (af.length > 1 ? " haalden" : " haalde") + " de finish niet. Dat telt niet als slechte vorm, want vaak is het pech of een val.";
    // Ploegen
    const P = {}; u.podium.slice(0, 10).forEach(r => { const p = data.ploeg(r, u.datum.slice(0, 4)); if (p) P[p] = (P[p] || 0) + 1; });
    const b = Object.entries(P).sort((x, y) => y[1] - x[1]).filter(x => x[1] > 2); if (b.length) z.ploeg = en(b.map(([p, n]) => `${p} had er ${n}`)) + " bij de eerste tien.";
    return z;
  }
  const NAAM = { verwacht: "Vooraf", beter: "Beter dan verwacht", minder: "Minder dan verwacht", uit: "Uitgevallen", ploeg: "Ploegen" };
  return { maak, NAAM };
})();
