import { classifica } from './torneo.js';
import { COLORI, colore, conSegno, el, faccia, numero, orario } from './comune.js';

const $ = (id) => document.getElementById(id);
const OGNI = 10_000;
let ultimo = '';
let timer;
let stato = null;
let festa = false;     // da mezzanotte in poi: podio e campione al posto della sola lista
let daSvelare = false; // l'animazione del podio parte una volta sola
const calmo = matchMedia('(prefers-reduced-motion: reduce)');

function disegna(s) {
  const righe = classifica(s);
  const iniziato = s.movimenti.length > 0;
  const voci = () => [...$('podio').children, ...$('classifica').children];
  const svela = festa && daSvelare && iniziato;
  const prima = svela ? new Map() : new Map(voci().map((r) => [r.dataset.id, r.getBoundingClientRect()]));
  const indice = new Map(s.persone.map((p, i) => [p.id, i]));

  $('vuoto').hidden = righe.length > 0;
  $('vuoto').textContent = 'Ancora nessun iscritto. Appena si aggiungono le persone, la classifica compare qui.';
  const sulPodio = festa && iniziato ? 3 : 0;
  const campioni = righe.filter((r) => r.posto === 1).map((r) => r.nome);
  $('campione').hidden = $('podio').hidden = !sulPodio || !righe.length;
  $('campione').textContent = `${campioni.length > 1 ? 'Campioni' : 'Campione'} dell'anno: ${new Intl.ListFormat('it').format(campioni)}!`;
  $('podio').replaceChildren(...righe.slice(0, sulPodio).map((r) => el('li', { class: `p${r.posto}`, 'data-id': r.id },
    el('div', { class: 'testa' }, faccia(indice.get(r.id)), r.posto === 1 ? corona() : null),
    el('span', { class: 'nome' }, r.nome),
    el('div', { class: 'gradino', style: `background:${colore(indice.get(r.id))}` }, el('b', {}, numero(r.totale)), el('span', {}, `${r.posto}º posto`)))));
  $('classifica').replaceChildren(...righe.slice(sulPodio).map((r) => {
    const primo = iniziato && r.posto === 1;
    return el('li', { class: `posto${primo ? ' primo' : ''}`, 'data-id': r.id, style: primo ? `background:${chiaro(colore(indice.get(r.id)))}` : null },
      el('span', { class: 'pos' }, iniziato ? String(r.posto) : '–'),
      faccia(indice.get(r.id)),
      el('span', { class: 'nome' }, r.nome),
      el('span', { class: 'totale' }, numero(r.totale)));
  }));
  if (svela) {
    daSvelare = false;
    svelaPodio();
  }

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
    if (testo !== ultimo) { stato = JSON.parse(testo); disegna(stato); ultimo = testo; }
    $('stato').textContent = 'Si aggiorna da solo.';
  } catch {
    $('stato').textContent = 'Connessione persa, riprovo tra poco.';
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
  if (calmo.matches) return;
  const [uno, due, tre] = $('podio').children;
  const entra = (e, delay) => e?.animate([
    { transform: 'translateY(70vh)', opacity: 0 }, { transform: 'none', opacity: 1 },
  ], { delay, duration: 750, easing: 'cubic-bezier(.2,1.3,.4,1)', fill: 'backwards' });
  const spunta = (e, delay) => e?.animate([
    { transform: 'scale(0) rotate(-12deg)' }, { transform: 'scale(1.18) rotate(4deg)', offset: 0.6 }, { transform: 'none' },
  ], { delay, duration: 700, easing: 'ease-out', fill: 'backwards' });
  entra(tre, 300);
  entra(due, 1300);
  entra(uno, 2800);
  uno.querySelector('.corona').animate([
    { transform: 'translateY(-60vh) rotate(-50deg)' }, { transform: 'none' },
  ], { delay: 3500, duration: 700, easing: 'cubic-bezier(.3,1.2,.5,1)', fill: 'backwards' });
  spunta($('campione'), 4100);
  [...$('classifica').children].forEach((r) => r.animate([{ opacity: 0 }, { opacity: 1 }], { delay: 4600, duration: 500, fill: 'backwards' }));
  setTimeout(coriandoli, 4100);
}

function coriandoli() {
  const c = el('canvas', { id: 'coriandoli', 'aria-hidden': 'true' });
  document.body.append(c);
  const L = c.width = innerWidth;
  const H = c.height = innerHeight;
  const g = c.getContext('2d');
  const tinte = [...COLORI, '#fff', '#d81e68'];
  // Due cannoni dagli angoli in basso.
  const pezzi = Array.from({ length: 220 }, (_, i) => {
    const lato = i % 2 ? 1 : -1;
    const forza = 0.5 + Math.random() * 0.75;
    return {
      x: lato < 0 ? 0 : L, y: H, vx: -lato * forza * L * 0.65, vy: -forza * H * 1.25,
      r: 5 + Math.random() * 7, giro: Math.random() * 6, vg: Math.random() * 10 - 5,
      tinta: tinte[i % tinte.length], tondo: i % 3 === 0, via: Math.random() * 1.6,
    };
  });
  const inizio = performance.now();
  let prima = inizio;
  requestAnimationFrame(function passo(ora) {
    const dt = Math.min(0.05, (ora - prima) / 1000);
    const t = (ora - inizio) / 1000;
    prima = ora;
    if (t > 8) return c.remove();
    g.clearRect(0, 0, L, H);
    for (const p of pezzi) {
      if (t < p.via) continue;
      p.vy = Math.min(p.vy + H * 0.9 * dt, H * 0.28);
      p.vx *= 1 - 0.9 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.giro += p.vg * dt;
      g.save();
      g.translate(p.x, p.y); g.rotate(p.giro); g.fillStyle = p.tinta;
      g.beginPath();
      if (p.tondo) g.arc(0, 0, p.r * 0.7, 0, 7); else g.roundRect(-p.r, -p.r / 2, p.r * 2, p.r * Math.abs(Math.cos(p.giro * 2)) + 1, 2);
      g.fill(); g.restore();
    }
    requestAnimationFrame(passo);
  });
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
    festa = daSvelare = true;
    if (stato) disegna(stato);
    return;
  }
  const g = Math.floor(s / 86400);
  const due = (n) => String(n).padStart(2, '0');
  const hms = `${due(Math.floor(s / 3600) % 24)}:${due(Math.floor(s / 60) % 60)}:${due(s % 60)}`;
  p.classList.toggle('ultimi-secondi', s <= 10);
  p.textContent = s <= 10 ? String(s) : g ? `${g} ${g === 1 ? 'giorno' : 'giorni'} ${hms}` : hms;
}
orologio = setInterval(battito, 250);
battito();

// Le lettere del titolo ballano un po', ognuna per conto suo.
$('titolo').replaceChildren(...[...$('titolo').textContent].map((l, i) => (l === ' '
  ? el('span', { class: 'spazio' })
  : el('span', { style: `transform:translateY(${[0, -.05, .03, -.03, .04][i % 5]}em) rotate(${[-4, 3, -2, 4, -3, 2, 3][i % 7]}deg)` }, l))));

aggiorna();
