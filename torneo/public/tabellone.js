import { classifica, SQUADRE } from './torneo.js';
import {
  bannerCena, chiSono, COLORI, colore, conSegno, el, faccia, numero, orario, titolone,
} from './comune.js';
import {
  anima, bolla, conta, coriandoli, salta, scivola, sincronizza, spunta,
} from './moto.js';
import { sfondo } from './sfondo.js';

const cielo = sfondo({ fuochi: true });

const $ = (id) => document.getElementById(id);
const OGNI = 10_000;
let ultimo = '';
let timer;
const io = chiSono();
let stato = null;
let passata = false;   // è scoccata la mezzanotte
let festa = false;     // torneo finito: podio e campione al posto della sola lista
let daSvelare = false; // l'animazione del podio parte una volta sola
let totali = null; // punteggi già mostrati, per sapere chi ne ha presi

// Finisce a mezzanotte, a meno che chi gestisce non l'abbia prorogato.
const finito = (s) => s.fine === 'finito' || (passata && (anteprima || s.fine !== 'mano'));

function disegna(s) {
  if (finito(s) !== festa) {
    festa = daSvelare = !festa;
    if (festa) cielo.festa();
  }
  const righe = classifica(s);
  const iniziato = s.movimenti.length > 0;
  const voci = () => [...$('podio').children, ...$('classifica').children];
  const svela = festa && daSvelare && iniziato;
  const indice = new Map(s.persone.map((p, i) => [p.id, i]));

  $('vuoto').hidden = righe.length > 0;
  $('vuoto').textContent = 'Ancora nessun iscritto. Appena si aggiungono le persone, la classifica compare qui.';
  const sulPodio = festa && iniziato ? 3 : 0;
  const campioni = righe.filter((r) => r.posto === 1).map((r) => r.nome);
  $('campione').hidden = $('podio').hidden = !sulPodio || !righe.length;
  $('campione').textContent = `${campioni.length > 1 ? 'Campioni' : 'Campione'} dell'anno: ${new Intl.ListFormat('it').format(campioni)}!`;
  const podio = righe.slice(0, sulPodio).map((r) => el('li', { class: `p${r.posto}`, 'data-id': r.id },
    el('div', { class: 'testa' }, faccia(r, indice.get(r.id)), r.posto === 1 ? corona() : null),
    el('span', { class: 'nome' }, r.nome, r.id === io ? el('span', { class: 'tu' }, 'tu') : null),
    el('div', { class: 'gradino', style: `background:${colore(r, indice.get(r.id))}` }, el('b', {}, numero(r.totale)), el('span', {}, `${r.posto}º posto`))));
  const lista = righe.slice(sulPodio).map((r) => {
    const primo = iniziato && r.posto === 1;
    return el('li', { class: `posto${primo ? ' primo' : ''}`, 'data-id': r.id, style: primo ? `background:${chiaro(colore(r, indice.get(r.id)))}` : null },
      el('span', { class: 'pos' }, iniziato ? String(r.posto) : '–'),
      faccia(r, indice.get(r.id)),
      el('span', { class: 'nome' }, r.nome, r.id === io ? el('span', { class: 'tu' }, 'tu') : null),
      el('span', { class: 'totale' }, numero(r.totale)));
  });

  const cambia = () => {
    sincronizza($('podio'), podio);
    sincronizza($('classifica'), lista);
  };
  if (svela) {
    daSvelare = false;
    cambia();
    svelaPodio();
  } else {
    scivola(voci, cambia, { scaglione: totali ? 0 : 70 });
    // Chi ha preso punti festeggia: numero che corre, bolla e salto della faccina.
    for (const v of totali ? voci() : []) {
      const da = totali.get(v.dataset.id);
      const a = righe.find((r) => r.id === v.dataset.id).totale;
      if (da === undefined || da === a) continue;
      const n = v.querySelector('.totale, .gradino b');
      conta(n, da, a, numero);
      // La riga sta scivolando: la bolla parte quando è arrivata.
      setTimeout(() => bolla(n, conSegno(a - da), a < da), 500);
      if (a > da) salta(v.querySelector('.faccia'), 200);
    }
  }
  totali = new Map(righe.map((r) => [r.id, r.totale]));

  const persone = new Map(s.persone.map((p) => [p.id, p.nome]));
  const giochi = new Map(s.giochi.map((g) => [g.id, g.nome]));
  $('lato').hidden = !iniziato;
  $('colonne').classList.toggle('con-lato', iniziato);
  const ultimi = s.movimenti.slice(-6).reverse().map((m) => el('li', { 'data-id': m.id },
    faccia(s.persone[indice.get(m.persona)], indice.get(m.persona)),
    el('div', { class: 'taglia' }, el('b', { class: 'taglia' }, persone.get(m.persona)), el('span', { class: 'nota' }, `${giochi.get(m.gioco)}, ${orario(m.ora)}`)),
    el('span', { class: `punti${m.punti < 0 ? ' meno' : ''}` }, conSegno(m.punti))));
  scivola(() => [...$('ultimi').children], () => sincronizza($('ultimi'), ultimi), { scaglione: 70 });

  if (bannerCena($('banner'), s)) spunta($('banner'));
  $('cena').hidden = s.cena?.fase !== 'chiusa';
  sincronizza($('cenaRisultati'), (s.cena?.risultati || []).map((r) => el('li', { 'data-id': r.id },
    el('span', { class: 'punti' }, `${r.posto}º`),
    el('div', {}, el('b', {}, SQUADRE.find((q) => q.id === r.id).nome), el('span', { class: 'nota' }, s.persone.filter((p) => s.cena.membri[p.id] === r.id).map((p) => p.nome).join(', '))),
    el('span', { class: 'punti' }, r.media.toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 2 })))));

  $('dettaglio').hidden = !(righe.length && s.giochi.length);
  const migliori = Object.fromEntries(s.giochi.map((g) => [g.id, Math.max(0, ...righe.map((r) => r.perGioco[g.id] || 0))]));
  sincronizza($('tabella'), [
    el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Nome'), ...s.giochi.map((g) => el('th', { scope: 'col' }, g.nome)), el('th', { scope: 'col' }, 'Totale'))),
    el('tbody', {}, ...righe.map((r) => el('tr', {}, el('th', { scope: 'row' }, r.nome),
      ...s.giochi.map((g) => {
        const n = r.perGioco[g.id];
        return el('td', { class: `num${n && n === migliori[g.id] ? ' migliore' : ''}` }, el('span', {}, n === undefined ? '–' : numero(n)));
      }), el('td', { class: 'num' }, numero(r.totale))))),
  ]);
}

async function aggiorna() {
  clearTimeout(timer);
  try {
    const r = await fetch('/api/torneo', { signal: AbortSignal.timeout(12_000) });
    if (!r.ok) throw new Error(r.status);
    const testo = await r.text();
    if (testo !== ultimo) { stato = JSON.parse(testo); disegna(stato); ultimo = testo; }
    $('stato').hidden = true;
  } catch {
    $('stato').hidden = false;
    if (!ultimo) $('vuoto').textContent = 'Non riesco a caricare i punteggi. Riprovo tra poco.';
  }
  clearTimeout(timer);
  if (!document.hidden) timer = setTimeout(aggiorna, OGNI);
}
document.addEventListener('visibilitychange', () => (document.hidden ? clearTimeout(timer) : aggiorna()));

// ── Mezzanotte ────────────────────────────────
const chiaro = (c) => `color-mix(in srgb, ${c} 55%, #fff)`;

function corona() {
  const t = document.createElement('template');
  t.innerHTML = '<svg class="corona" viewBox="0 0 100 62" aria-hidden="true"><path d="M10 54 4 16q0-6 6-3l18 14L45 5q5-6 10 0l17 22 18-14q6-3 6 3l-6 38q-1 5-6 5H16q-5 0-6-5z" fill="#fff" stroke="#2c1a5e" stroke-width="5" stroke-linejoin="round"/><g fill="#d81e68"><circle cx="28" cy="45" r="5"/><circle cx="50" cy="45" r="5"/><circle cx="72" cy="45" r="5"/></g></svg>';
  return t.content.firstChild;
}

// Terzo, secondo, un attimo di suspense, poi il campione con corona e coriandoli.
function svelaPodio() {
  scrollTo(0, 0);
  const [uno, due, tre] = $('podio').children;
  const entra = (e, delay) => {
    anima(e, [{ transform: 'translateY(70vh)', opacity: 0 }, { transform: 'none', opacity: 1 }], { delay, duration: 750, easing: 'cubic-bezier(.2,1.3,.4,1)' });
    if (e) salta(e.querySelector('.testa'), delay + 700);
  };
  entra(tre, 300);
  entra(due, 1300);
  entra(uno, 2800);
  anima(uno.querySelector('.corona'), [{ transform: 'translateY(-60vh) rotate(-50deg)' }, { transform: 'none' }], { delay: 3500, duration: 700, easing: 'cubic-bezier(.3,1.2,.5,1)' });
  spunta($('campione'), 4100);
  [...$('classifica').children].forEach((r, i) => spunta(r, 4600 + i * 70));
  setTimeout(() => coriandoli([...COLORI, '#d81e68']), 4100);
}

// A dicembre si aspetta la mezzanotte del 31, negli altri mesi il torneo è finito.
// Con /?anteprima la mezzanotte arriva dopo dieci secondi, senza toccare i dati.
const adesso = new Date();
const anteprima = new URLSearchParams(location.search).has('anteprima');
const dicembre = adesso.getMonth() === 11;
const annoNuovo = adesso.getFullYear() + (dicembre || anteprima ? 1 : 0);
const mezzanotte = anteprima ? Date.now() + 10_500 : new Date(dicembre ? annoNuovo : adesso.getFullYear(), 0, 1).getTime();
let orologio;

function battito() {
  const p = $('attesa');
  const s = Math.ceil((mezzanotte - Date.now()) / 1000);
  p.hidden = false;
  if (s <= 0) {
    clearInterval(orologio);
    p.classList.remove('ultimi-secondi');
    p.removeAttribute('role');
    p.removeAttribute('aria-label');
    p.textContent = `Buon ${annoNuovo}!`;
    passata = true;
    cielo.festa();
    if (stato) disegna(stato);
    return;
  }
  const g = Math.floor(s / 86400);
  const due = (n) => String(n).padStart(2, '0');
  const hms = `${due(Math.floor(s / 3600) % 24)}:${due(Math.floor(s / 60) % 60)}:${due(s % 60)}`;
  p.classList.toggle('ultimi-secondi', s <= 10);
  if (s <= 10 && p.textContent !== String(s)) anima(p, [{ transform: 'scale(1.7)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.35 }, { transform: 'scale(.85)' }], { duration: 950, easing: 'ease-out' });
  p.textContent = s <= 10 ? String(s) : g ? `${g} ${g === 1 ? 'giorno' : 'giorni'} ${hms}` : hms;
}
orologio = setInterval(battito, 250);
battito();

titolone($('titolo'));
aggiorna();
