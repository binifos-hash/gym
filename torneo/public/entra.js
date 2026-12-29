import { VARIANTI } from './torneo.js';
import {
  avatarDi, disegnaFaccia, el, numero, ricordami, titolone,
} from './comune.js';

const $ = (id) => document.getElementById(id);
const NOMI = { colore: 'Colore', occhi: 'Occhi', bocca: 'Bocca', extra: 'Extra' };
const aCaso = () => Object.fromEntries(Object.entries(VARIANTI).map(([k, n]) => [k, Math.floor(Math.random() * n)]));
const codice = decodeURIComponent(location.hash.slice(1)).trim();

let avatar = aCaso();
let pezzo = 'colore';
let io = null; // profilo di chi è entrato

async function chiama(metodo, corpo) {
  let r;
  try {
    r = await fetch('/api/giocatore', {
      method: metodo,
      headers: corpo ? { 'Content-Type': 'application/json' } : {},
      body: corpo && JSON.stringify(corpo),
      signal: AbortSignal.timeout(20_000),
    });
  } catch { throw new Error('Connessione assente. Riprova.'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.errore || 'Qualcosa non ha funzionato. Riprova.'), { campo: d.campo });
  return d.profilo;
}

function mostra(quale) {
  $('carico').hidden = true;
  for (const id of ['nuovo', 'ritorno', 'profilo']) $(id).hidden = id !== quale;
  for (const e of document.querySelectorAll('.errore')) e.hidden = true;
  scrollTo(0, 0);
}

// ── Faccina ───────────────────────────────────
function disegna() {
  $('anteprima').replaceChildren(disegnaFaccia(avatar));
  $('pezzi').replaceChildren(...Object.keys(VARIANTI).map((k) => el('button', {
    type: 'button', 'aria-pressed': String(k === pezzo), onclick: () => { pezzo = k; disegna(); },
  }, NOMI[k])));
  $('varianti').setAttribute('aria-label', NOMI[pezzo]);
  $('varianti').replaceChildren(...Array.from({ length: VARIANTI[pezzo] }, (_, i) => el('button', {
    type: 'button', 'aria-label': `${NOMI[pezzo]} ${i + 1}`, 'aria-pressed': String(avatar[pezzo] === i), onclick: () => { avatar = { ...avatar, [pezzo]: i }; disegna(); },
  }, disegnaFaccia({ ...avatar, [pezzo]: i }))));
}
$('caso').addEventListener('click', () => { avatar = aCaso(); disegna(); });

// Lo stesso modulo serve per registrarsi e per cambiare faccina.
function apriModulo() {
  $('dati').style.display = io ? 'none' : 'grid';
  for (const c of $('dati').querySelectorAll('input')) c.disabled = Boolean(io);
  $('invia').textContent = io ? 'Salva faccina' : 'Entra nel torneo';
  $('lascia').hidden = !io;
  $('vaiEntra').hidden = Boolean(io);
  disegna();
  mostra('nuovo');
}

function apriProfilo(p) {
  io = p;
  ricordami(p.id);
  $('mia').replaceChildren(disegnaFaccia(avatarDi(p, p.indice)));
  $('saluto').textContent = `Ciao ${p.nome}!`;
  $('situazione').textContent = p.iniziato
    ? `Hai ${numero(p.totale)} ${Math.abs(p.totale) === 1 ? 'punto' : 'punti'}, posto ${p.posto} su ${p.persone}.`
    : 'Sei nel torneo. Si comincia a breve!';
  mostra('profilo');
}

function gestisci(modulo, azione) {
  modulo.addEventListener('submit', async (e) => {
    e.preventDefault();
    const b = modulo.querySelector('.forte');
    const errore = modulo.querySelector('.errore');
    b.disabled = true;
    errore.hidden = true;
    try {
      apriProfilo(await azione(Object.fromEntries(new FormData(modulo))));
      modulo.reset();
    } catch (err) {
      errore.textContent = err.message;
      errore.hidden = false;
      if (err.campo === 'codice') { $('rigaCodice').hidden = false; modulo.codice.focus(); }
    } finally { b.disabled = false; }
  });
}
gestisci($('modulo'), (d) => chiama('POST', io ? { azione: 'faccina', avatar } : { azione: 'registra', ...d, avatar }));
gestisci($('modRitorno'), (d) => chiama('POST', { azione: 'entra', ...d }));

$('vaiEntra').addEventListener('click', () => mostra('ritorno'));
$('vaiNuovo').addEventListener('click', apriModulo);
$('lascia').addEventListener('click', () => apriProfilo(io));
$('cambia').addEventListener('click', () => { avatar = avatarDi(io, io.indice); apriModulo(); });
$('esci').addEventListener('click', async () => {
  try {
    await chiama('DELETE');
    io = null;
    ricordami(null);
    mostra('ritorno');
  } catch (err) { $('situazione').textContent = err.message; }
});

titolone($('titolo'));
// Arrivando dal QR il codice c'è già: niente da scrivere.
if (codice) {
  $('modulo').codice.defaultValue = codice;
  $('rigaCodice').hidden = true;
}
async function avvia() {
  try {
    const p = await chiama('GET');
    if (p) return apriProfilo(p);
    ricordami(null);
    apriModulo();
  } catch (err) {
    $('carico').replaceChildren(`${err.message} `, el('button', { class: 'testuale', onclick: avvia }, 'Riprova'));
  }
}
avvia();
