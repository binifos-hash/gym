import { classifica } from './torneo.js';
import { conSegno, el, numero, orario } from './comune.js';

const $ = (id) => document.getElementById(id);
const OGNI = 10_000;
let ultimo = '';
let timer;
const calmo = matchMedia('(prefers-reduced-motion: reduce)');

function disegna(s) {
  const righe = classifica(s);
  const iniziato = s.movimenti.length > 0;
  const prima = new Map([...$('classifica').children].map((r) => [r.dataset.id, r.getBoundingClientRect().top]));

  $('vuoto').hidden = righe.length > 0;
  $('vuoto').textContent = 'Ancora nessun iscritto. Appena si aggiungono le persone, la classifica compare qui.';
  $('classifica').replaceChildren(...righe.map((r) => el('li', {
    class: `posto${iniziato && r.posto === 1 ? ' primo' : ''}`, 'data-id': r.id,
  },
  el('span', { class: 'pedina' }, iniziato ? String(r.posto) : '–'),
  el('span', { class: 'nome' }, r.nome),
  el('span', { class: 'totale' }, numero(r.totale)))));

  // Chi sale o scende scivola al suo nuovo posto.
  if (!calmo.matches) {
    for (const r of $('classifica').children) {
      const da = prima.get(r.dataset.id);
      const salto = da === undefined ? 0 : da - r.getBoundingClientRect().top;
      if (salto) r.animate([{ transform: `translateY(${salto}px)` }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
  }

  const persone = new Map(s.persone.map((p) => [p.id, p.nome]));
  const giochi = new Map(s.giochi.map((g) => [g.id, g.nome]));
  $('lato').hidden = !iniziato;
  $('colonne').classList.toggle('con-lato', iniziato);
  $('ultimi').replaceChildren(...s.movimenti.slice(-8).reverse().map((m) => el('li', {},
    el('b', { class: 'taglia' }, persone.get(m.persona)),
    el('span', { class: 'punti num' }, conSegno(m.punti)),
    el('span', { class: 'nota' }, `${giochi.get(m.gioco)}, ${orario(m.ora)}`))));

  $('dettaglio').hidden = !(righe.length && s.giochi.length);
  const migliori = Object.fromEntries(s.giochi.map((g) => [g.id, Math.max(0, ...righe.map((r) => r.perGioco[g.id] || 0))]));
  $('tabella').replaceChildren(
    el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Nome'), ...s.giochi.map((g) => el('th', { scope: 'col' }, g.nome)), el('th', { scope: 'col' }, 'Totale'))),
    el('tbody', {}, ...righe.map((r) => el('tr', {}, el('th', { scope: 'row' }, r.nome),
      ...s.giochi.map((g) => {
        const n = r.perGioco[g.id];
        return el('td', { class: `num${n && n === migliori[g.id] ? ' migliore' : ''}` }, n === undefined ? '–' : numero(n));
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
    p.replaceChildren(`Al ${anno + 1} ${g === 1 ? 'manca' : 'mancano'}`, el('b', {}, g ? `${g} ${g === 1 ? 'giorno' : 'giorni'} e ${hms}` : hms));
    p.hidden = false;
  } else p.hidden = true;
}
attesa();
setInterval(attesa, 1000);
