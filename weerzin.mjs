// Maakt van de weersverwachting in disciplines/weer.json één regel voor een koerspagina.
import { readFileSync, existsSync } from 'node:fs';
const PAD = 'disciplines/weer.json', WEER = existsSync(PAD) ? JSON.parse(readFileSync(PAD, 'utf8')) : {};
const g = x => String(Math.round(x) || 0);
// Hoeveel water zit er nog in de grond? Regen van gisteren telt zwaarder dan die van vorige week. Laatste dag = koersdag
export const nat = w => w.regen.reduce((a, r, i) => a + r * .75 ** (w.regen.length - 1 - i), 0);
export function bodem(w) { const s = w.sneeuw.slice(-3).reduce((a, x) => a + x, 0), n = nat(w); return s >= 2 && w.max < 4 ? 'sneeuw' : w.max <= 1 && w.min <= -3 ? 'bevroren' : n >= 15 ? 'modder' : n >= 6 ? 'nat' : 'droog'; }
const VELD = { sneeuw: 'Er ligt waarschijnlijk sneeuw.', bevroren: 'De grond is waarschijnlijk bevroren: snel, maar glad.', modder: 'Het heeft veel geregend, dus reken op modder.', nat: 'De grond is nat. Hier en daar kan het modderig zijn.', droog: 'De grond is vrij droog.' };
export function zin(w, veld) {
  const r = w.regen.at(-1), weg = [w.sneeuw.at(-1) >= 1 ? 'Er kan sneeuw vallen.' : r >= 5 ? 'Reken op een natte koers.' : '', w.wind >= 35 ? 'Er staat genoeg wind voor waaiers, als de weg open ligt.' : '', w.max >= 30 ? 'Het wordt heet.' : w.max <= 5 ? 'Het wordt koud.' : ''].filter(Boolean).join(' ');
  return `${g(w.max)} graden, ${r < .3 ? 'droog' : r < 1 ? 'een paar druppels regen' : g(r) + ' mm regen'} en wind tot ${g(w.wind)} km per uur. ${veld ? VELD[bodem(w)] : weg}`.trim();
}
// Alleen tonen als de koers nog komt en de verwachting niet ouder is dan drie dagen
export const weerRegel = (code, dag, vandaag, veld) => { const w = WEER[code]; return w && w.datum === dag && dag >= vandaag && Date.parse(vandaag) - Date.parse(w.op) < 3 * 864e5 ? `<p><b>Weer:</b> ${zin(w, veld)} <span class="z">Verwachting van <a href="https://open-meteo.com/">Open-Meteo</a>.</span></p>` : ''; };
