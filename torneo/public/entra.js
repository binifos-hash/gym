import { VARIANTI } from './torneo.js';
import {
  avatarDi, bannerCena, COLORI, disegnaFaccia, el, numero, ricordami, titolone,
} from './comune.js';
import {
  anima, calmo, coriandoli, MOLLA, salta, sincronizza, spunta,
} from './moto.js';
import { sfondo } from './sfondo.js';

const $ = (id) => document.getElementById(id);
const NOMI = { colore: 'Colore', occhi: 'Occhi', bocca: 'Bocca', extra: 'Extra' };
const aCaso = () => Object.fromEntries(Object.entries(VARIANTI).map(([k, n]) => [k, Math.floor(Math.random() * n)]));
const soloCodice = (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, '');
const codice = soloCodice(location.hash.slice(1));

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
  anima($(quale), [{ transform: 'translateY(26px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
}

// ── Cubetti ───────────────────────────────────
function cubetti(campo) {
  const quanti = Number(campo.dataset.cubetti);
  const pulisci = campo.name === 'pin' ? (v) => v.replace(/\D/g, '') : soloCodice;
  const caselle = Array.from({ length: quanti }, () => el('span', { 'aria-hidden': 'true' }));
  const scatola = el('div', { class: 'cubetti' });
  campo.replaceWith(scatola);
  scatola.append(campo, ...caselle);
  const mostraValore = () => caselle.forEach((c, i) => {
    const lettera = campo.value[i] || '';
    if (lettera && c.textContent !== lettera) anima(c, [{ transform: 'scale(.7)' }, { transform: 'none' }], { duration: 300, easing: MOLLA });
    c.textContent = lettera;
    c.className = `${lettera ? 'pieno' : ''}${i === Math.min(campo.value.length, quanti - 1) ? ' attivo' : ''}`;
  });
  // Si scrive e si cancella sempre dal fondo: il cursore non si vede.
  const inFondo = () => campo.setSelectionRange(campo.value.length, campo.value.length);
  campo.addEventListener('input', () => {
    campo.value = pulisci(campo.value).slice(0, quanti);
    mostraValore();
  });
  campo.addEventListener('focus', inFondo);
  campo.addEventListener('click', inFondo);
  campo.form.addEventListener('reset', () => setTimeout(mostraValore));
  mostraValore();
  campo.svuota = () => { campo.value = ''; mostraValore(); };
}

// ── Faccina ───────────────────────────────────
function disegna() {
  sincronizza($('anteprima'), [disegnaFaccia(avatar)]);
  $('pezzi').style.setProperty('--i', Object.keys(VARIANTI).indexOf(pezzo));
  sincronizza($('pezzi'), Object.keys(VARIANTI).map((k) => el('button', {
    type: 'button', 'aria-pressed': String(k === pezzo), onclick: () => { pezzo = k; disegna(); },
  }, NOMI[k])));
  $('varianti').setAttribute('aria-label', NOMI[pezzo]);
  sincronizza($('varianti'), Array.from({ length: VARIANTI[pezzo] }, (_, i) => el('button', {
    type: 'button', 'aria-label': `${NOMI[pezzo]} ${i + 1}`, 'aria-pressed': String(avatar[pezzo] === i), onclick: () => { avatar = { ...avatar, [pezzo]: i }; disegna(); molleggia(); },
  }, disegnaFaccia({ ...avatar, [pezzo]: i }))));
}
const molleggia = () => anima($('anteprima').firstChild, [
  { transform: 'scale(1.14, .84)' }, { transform: 'scale(.93, 1.09)', offset: 0.4 }, { transform: 'scale(1.04, .97)', offset: 0.7 }, { transform: 'none' },
], { duration: 480, easing: 'ease-out' });

// Gira qualche faccina a vuoto prima di fermarsi, come una slot machine.
let giro;
$('caso').addEventListener('click', () => {
  clearTimeout(giro);
  let restano = calmo.matches ? 1 : 8;
  (function gira() {
    avatar = aCaso();
    disegna();
    if (--restano) giro = setTimeout(gira, 60 + (8 - restano) * 14);
    else molleggia();
  }());
});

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

function apriProfilo(p, nuovo) {
  io = p;
  ricordami(p.id);
  $('mia').replaceChildren(disegnaFaccia(avatarDi(p, p.indice)));
  $('saluto').textContent = `Ciao ${p.nome}!`;
  $('situazione').textContent = p.iniziato
    ? `Hai ${numero(p.totale)} ${Math.abs(p.totale) === 1 ? 'punto' : 'punti'}, posto ${p.posto} su ${p.persone}.`
    : 'Sei nel torneo. Si comincia a breve!';
  mostra('profilo');
  controllaCena();
  if (nuovo) {
    anima($('mia').firstChild, [{ transform: 'scale(0) rotate(-200deg)' }, { transform: 'none' }], { duration: 750, easing: MOLLA });
    coriandoli(COLORI, { quanti: 110, durata: 5, raffiche: 0.4 });
  } else salta($('mia').firstChild, 250);
}

// Finché il profilo è aperto, guarda se è partita la votazione della cena.
let timerCena;
async function controllaCena() {
  clearTimeout(timerCena);
  if (document.hidden || $('profilo').hidden) return;
  try {
    const r = await fetch('/api/torneo', { signal: AbortSignal.timeout(12_000) });
    if (r.ok && bannerCena($('banner'), await r.json())) spunta($('banner'));
  } catch { /* si riprova al giro dopo */ }
  clearTimeout(timerCena);
  timerCena = setTimeout(controllaCena, 10_000);
}
document.addEventListener('visibilitychange', controllaCena);

function gestisci(modulo, azione) {
  modulo.addEventListener('submit', async (e) => {
    e.preventDefault();
    const b = modulo.querySelector('.forte');
    const errore = modulo.querySelector('.errore');
    b.disabled = true;
    errore.hidden = true;
    try {
      const nuovo = modulo.id === 'modulo' && !io;
      apriProfilo(await azione(Object.fromEntries(new FormData(modulo))), nuovo);
      modulo.reset();
    } catch (err) {
      errore.textContent = err.message;
      errore.hidden = false;
      anima(modulo, [0, -10, 9, -7, 5, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 380 });
      if (err.campo === 'pin') { modulo.pin.svuota(); modulo.pin.focus(); }
      if (err.campo === 'codice') { $('rigaCodice').hidden = false; modulo.codice.svuota(); modulo.codice.focus(); }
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

sfondo({ fuochi: true });
titolone($('titolo'));
// Arrivando dal QR il codice c'è già: niente da scrivere.
if (codice.length === 5) {
  $('modulo').codice.defaultValue = codice;
  $('rigaCodice').hidden = true;
}
document.querySelectorAll('[data-cubetti]').forEach(cubetti);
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
