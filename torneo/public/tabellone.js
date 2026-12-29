import { classifica } from './torneo.js';
import { colore, conSegno, el, faccia, numero, orario } from './comune.js';

const $ = (id) => document.getElementById(id);
const OGNI = 10_000;
let ultimo = '';
let timer;
const calmo = matchMedia('(prefers-reduced-motion: reduce)');

function disegna(s) {
  const righe = classifica(s);
  const iniziato = s.movimenti.length > 0;
  const voci = () => [...$('podio').children, ...$('classifica').children];
  const prima = new Map(voci().map((r) => [r.dataset.id, r.getBoundingClientRect()]));
  const indice = new Map(s.persone.map((p, i) => [p.id, i]));

  $('vuoto').hidden = righe.length > 0;
  $('vuoto').textContent = 'Ancora nessun iscritto. Appena si aggiungono le persone, la classifica compare qui.';
  // Il podio serve solo quando qualcuno ha dei punti.
  const sulPodio = iniziato && righe.length >= 3 ? 3 : 0;
  $('podio').hidden = !sulPodio;
  $('podio').replaceChildren(...righe.slice(0, sulPodio).map((r) => el('li', { class: `p${r.posto}`, 'data-id': r.id },
    faccia(indice.get(r.id)),
    el('span', { class: 'nome' }, r.nome),
    el('div', { class: 'gradino', style: `background:${colore(indice.get(r.id))}` }, el('b', {}, numero(r.totale)), el('span', {}, `${r.posto}º posto`)))));
  $('classifica').replaceChildren(...righe.slice(sulPodio).map((r) => el('li', { class: 'posto', 'data-id': r.id },
    el('span', { class: 'pos' }, iniziato ? String(r.posto) : '–'),
    faccia(indice.get(r.id)),
    el('span', { class: 'nome' }, r.nome),
    el('span', { class: 'totale' }, numero(r.totale)))));

  // Chi sale o scende scivola al suo nuovo posto.
  if (!calmo.matches) {
    for (const r of voci()) {
      const da = prima.get(r.dataset.id);
      if (!da) continue;
      const a = r.getBoundingClientRect();
      const x = da.left - a.left;
      const y = da.top - a.top;
      if (x || y) r.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.3,1.3,.5,1)' });
    }
  }

  const persone = new Map(s.persone.map((p) => [p.id, p.nome]));
  const giochi = new Map(s.giochi.map((g) => [g.id, g.nome]));
  $('lato').hidden = !iniziato;
  $('colonne').classList.toggle('con-lato', iniziato);
  $('ultimi').replaceChildren(...s.movimenti.slice(-6).reverse().map((m) => el('li', {},
    faccia(indice.get(m.persona)),
    el('div', { class: 'taglia' }, el('b', { class: 'taglia' }, persone.get(m.persona)), el('span', { class: 'nota' }, `${giochi.get(m.gioco)}, ${orario(m.ora)}`)),
    el('span', { class: `punti${m.punti < 0 ? ' meno' : ''}` }, conSegno(m.punti)))));

  $('dettaglio').hidden = !(righe.length && s.giochi.length);
  const migliori = Object.fromEntries(s.giochi.map((g) => [g.id, Math.max(0, ...righe.map((r) => r.perGioco[g.id] || 0))]));
  $('tabella').replaceChildren(
    el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Nome'), ...s.giochi.map((g) => el('th', { scope: 'col' }, g.nome)), el('th', { scope: 'col' }, 'Totale'))),
    el('tbody', {}, ...righe.map((r) => el('tr', {}, el('th', { scope: 'row' }, r.nome),
      ...s.giochi.map((g) => {
        const n = r.perGioco[g.id];
        return el('td', { class: `num${n && n === migliori[g.id] ? ' migliore' : ''}` }, el('span', {}, n === undefined ? '–' : numero(n)));
      }), el('td', { class: 'num' }, numero(r.totale))))),
  );
}

async function aggiorna() {
  clearTimeout(timer);
  try {
    const r = await fetch('/api/torneo', { signal: AbortSignal.timeout(12_000) });
    if (!r.ok) throw new Error(r.status);
    const testo = await r.text();
    if (testo !== ultimo) { disegna(JSON.parse(testo)); ultimo = testo; }
    $('stato').textContent = 'Si aggiorna da solo.';
  } catch {
    $('stato').textContent = 'Connessione persa, riprovo tra poco.';
    if (!ultimo) $('vuoto').textContent = 'Non riesco a caricare i punteggi. Riprovo tra poco.';
  }
  clearTimeout(timer);
  if (!document.hidden) timer = setTimeout(aggiorna, OGNI);
}
document.addEventListener('visibilitychange', () => (document.hidden ? clearTimeout(timer) : aggiorna()));
aggiorna();

// Conto alla rovescia: solo negli ultimi giorni di dicembre, poi gli auguri.
function attesa() {
  const ora = new Date();
  const anno = ora.getFullYear();
  const p = $('attesa');
  if (ora.getMonth() === 0 && ora.getDate() === 1) {
    p.replaceChildren(el('b', {}, `Buon ${anno}!`));
    p.hidden = false;
  } else if (ora.getMonth() === 11) {
    const s = Math.max(0, Math.floor((new Date(anno + 1, 0, 1) - ora) / 1000));
    const g = Math.floor(s / 86400);
    const due = (n) => String(n).padStart(2, '0');
    const hms = `${due(Math.floor(s / 3600) % 24)}:${due(Math.floor(s / 60) % 60)}:${due(s % 60)}`;
    p.replaceChildren(`Al ${anno + 1} ${g === 1 ? 'manca' : 'mancano'} `, el('b', {}, g ? `${g} ${g === 1 ? 'giorno' : 'giorni'} e ${hms}` : hms));
    p.hidden = false;
  } else p.hidden = true;
}
attesa();
setInterval(attesa, 1000);
