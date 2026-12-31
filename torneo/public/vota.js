import { COLORI, el, titolone } from './comune.js';
import { anima, coriandoli, sincronizza, spunta } from './moto.js';
import { sfondo } from './sfondo.js';

const $ = (id) => document.getElementById(id);
let cena;
let voti = {};

async function chiama(corpo) {
  let r;
  try {
    r = await fetch('/api/giocatore', {
      method: corpo ? 'POST' : 'GET',
      headers: corpo ? { 'Content-Type': 'application/json' } : {},
      body: corpo && JSON.stringify(corpo),
      signal: AbortSignal.timeout(20_000),
    });
  } catch { throw new Error('Connessione assente. Riprova.'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.errore || 'Qualcosa non ha funzionato. Riprova.');
  return d;
}

function esito(titolo, testo, { vai = '/', etichetta = 'Guarda il tabellone', cambia = false } = {}) {
  $('carico').hidden = $('scheda').hidden = true;
  $('esito').hidden = false;
  $('esitoTitolo').textContent = titolo;
  $('esitoTesto').textContent = testo;
  $('esitoVai').href = vai;
  $('esitoVai').textContent = etichetta;
  $('cambia').hidden = !cambia;
  scrollTo(0, 0);
  spunta($('esito'));
}

function disegna() {
  sincronizza($('piatti'), cena.piatti.map((q) => el('div', { class: 'voce piatto', 'data-id': q.id },
    el('div', { class: 'capo' }, el('div', {}, el('b', {}, q.nome), el('span', { class: 'nota' }, q.cuochi.length ? `di ${new Intl.ListFormat('it').format(q.cuochi)}` : ''))),
    el('div', { class: 'voti', role: 'group', 'aria-label': `Voto per ${q.nome}` }, ...[0, 1, 2, 3, 4, 5].map((n) => el('button', {
      type: 'button', 'aria-pressed': String(voti[q.id] === n), 'aria-label': `${q.nome}: ${n}`,
      onclick: (e) => { voti = { ...voti, [q.id]: n }; $('errore').hidden = true; disegna(); spunta(e.currentTarget); },
    }, String(n)))))));
}

function apriScheda() {
  voti = Object.fromEntries(cena.piatti.filter((q) => q.id in cena.voti).map((q) => [q.id, cena.voti[q.id]]));
  $('carico').hidden = $('esito').hidden = true;
  $('scheda').hidden = false;
  $('intro').textContent = `Dai un voto da 0 a 5 a ogni portata.${cena.mia ? ` La tua (${cena.mia}) non la voti.` : ''}`;
  disegna();
  scrollTo(0, 0);
}

function sbaglio(testo) {
  $('errore').textContent = testo;
  $('errore').hidden = false;
  anima($('errore'), [0, -10, 9, -7, 5, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 380 });
}

$('scheda').addEventListener('submit', async (e) => {
  e.preventDefault();
  const manca = cena.piatti.find((q) => !(q.id in voti));
  if (manca) return sbaglio(`Manca il voto per ${manca.nome}.`);
  $('invia').disabled = true;
  try {
    ({ cena } = await chiama({ azione: 'vota', voti }));
    esito('Voti inviati!', 'Restano segreti. Puoi cambiarli finché la votazione è aperta.', { cambia: true });
    coriandoli(COLORI, { quanti: 90, durata: 4, raffiche: 0.3 });
  } catch (err) { sbaglio(err.message); } finally { $('invia').disabled = false; }
});
$('cambia').addEventListener('click', apriScheda);

async function avvia() {
  try {
    const d = await chiama();
    cena = d.cena;
    if (!d.profilo) esito('Chi sei?', 'Per votare devi prima entrare nel torneo.', { vai: '/entra', etichetta: 'Entra' });
    else if (cena?.fase !== 'voto') esito(cena?.fase === 'chiusa' ? 'Votazione chiusa' : 'Non si vota ancora', cena?.fase === 'chiusa' ? 'I risultati sono sul tabellone.' : 'Quando si comincia, il tabellone te lo dice.');
    else if (cena.votato) esito('Hai già votato', 'Puoi cambiare i voti finché la votazione è aperta.', { cambia: true });
    else apriScheda();
  } catch (err) {
    $('carico').replaceChildren(`${err.message} `, el('button', { class: 'testuale', onclick: avvia }, 'Riprova'));
  }
}

sfondo({ fuochi: true });
titolone($('titolo'));
avvia();
