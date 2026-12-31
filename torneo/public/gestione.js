import {
  applica, CENA, classifica, ErroreTorneo, SQUADRE, statoVuoto,
} from './torneo.js';
import { conSegno, el, faccia, numero, orario } from './comune.js';
import {
  anima, bolla, MOLLA, salta, scivola, sincronizza,
} from './moto.js';
import { sfondo } from './sfondo.js';

sfondo(); // senza fuochi: qui si lavora

const $ = (id) => document.getElementById(id);
const nuovoId = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => b.toString(16).padStart(2, '0')).join('');
const plurale = (n) => `${numero(n)} ${Math.abs(n) === 1 ? 'punto' : 'punti'}`;

let salvato = statoVuoto(); // ultimo stato confermato dal server
let inAttesa = [];          // operazioni non ancora confermate
let stato = salvato;        // quello che si vede: salvato + inAttesa
let inviando = false;
let gioco = null;

// ── Rete ──────────────────────────────────────
async function chiama(dove, metodo = 'GET', corpo) {
  const r = await fetch(`/api/${dove}`, {
    method: metodo,
    headers: corpo ? { 'Content-Type': 'application/json' } : {},
    body: corpo && JSON.stringify(corpo),
    signal: AbortSignal.timeout(20_000),
  });
  const dati = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(dati.errore || 'Qualcosa non ha funzionato.'), { codice: r.status });
  return dati;
}

function ricalcola() {
  stato = inAttesa.reduce((s, op) => {
    try { return applica(s, op); } catch { return s; }
  }, salvato);
  disegna();
}

// Il tocco si vede subito; i tocchi ravvicinati partono insieme.
function esegui(...ops) {
  try {
    ops.reduce((s, op) => applica(s, op), stato);
  } catch (err) {
    if (!(err instanceof ErroreTorneo)) throw err;
    avvisa(err.message);
    return false;
  }
  inAttesa.push(...ops);
  ricalcola();
  setTimeout(invia, 400);
  return true;
}

// Per ciò che solo il server può calcolare (i voti non arrivano mai qui).
async function subito(op) {
  if (inviando || inAttesa.length) return avvisa('Aspetta un attimo, sto ancora salvando.');
  inviando = true;
  try {
    const r = await chiama('modifica', 'POST', { operazioni: [op] });
    salvato = r.stato;
    ricalcola();
    if (r.errori.length) avvisa(r.errori[0]);
  } catch (err) {
    if (err.codice === 401) mostraAccesso('Accesso scaduto. Rientra e riprova.');
    else avvisa('Non riuscito, controlla la connessione e riprova.');
  } finally {
    inviando = false;
    invia();
  }
}

async function invia() {
  if (inviando || !inAttesa.length) return;
  inviando = true;
  const lotto = inAttesa.slice(0, 200);
  try {
    const r = await chiama('modifica', 'POST', { operazioni: lotto });
    salvato = r.stato;
    inAttesa = inAttesa.slice(lotto.length);
    if (r.errori.length) avvisa(r.errori[0]);
    else if (nonSalvato) { nonSalvato = false; avvisa('Tutto salvato.'); }
    ricalcola();
    inviando = false;
    invia();
  } catch (err) {
    inviando = false;
    if (err.codice === 401) return mostraAccesso('Accesso scaduto. Rientra: le modifiche in sospeso verranno salvate.');
    nonSalvato = true;
    avvisa('Non salvato, controlla la connessione. Riprovo da solo.', { testo: 'Riprova', azione: invia }, true);
    setTimeout(invia, 5000);
  }
}
let nonSalvato = false;
addEventListener('beforeunload', (e) => { if (inAttesa.length) e.preventDefault(); });

async function ricarica() {
  if (inviando || inAttesa.length) return;
  const r = await chiama('modifica');
  if (inviando || inAttesa.length) return;
  salvato = r.stato;
  ricalcola();
}

// ── Avvisi e finestre ─────────────────────────
let timerAvviso;
function avvisa(testo, bottone, fisso) {
  clearTimeout(timerAvviso);
  for (const a of $('avviso').getAnimations()) a.finish();
  $('avviso').replaceChildren(el('span', {}, testo), bottone
    ? el('button', { onclick: () => { $('avviso').hidden = true; bottone.azione(); } }, bottone.testo) : '');
  $('avviso').hidden = false;
  anima($('avviso'), [{ transform: 'translate(-50%, 130%)' }, { transform: 'translate(-50%, 0)' }], { duration: 420, easing: MOLLA });
  if (!fisso) timerAvviso = setTimeout(async () => {
    const via = anima($('avviso'), [{ transform: 'translate(-50%, 0)' }, { transform: 'translate(-50%, 160%)' }], { duration: 260, easing: 'ease-in', fill: 'both' });
    await via?.finished;
    $('avviso').hidden = true;
    via?.cancel();
  }, 5000);
}

function finestra(titolo, contenuto, conferma, azione, pericolo) {
  const d = $('finestra');
  const errore = el('p', { class: 'errore', role: 'alert', hidden: true });
  d.replaceChildren(el('form', {
    onsubmit: (e) => {
      e.preventDefault();
      try {
        const ops = [azione(new FormData(e.target))].flat().filter(Boolean);
        ops.reduce((s, op) => applica(s, op), stato);
        d.close();
        esegui(...ops);
      } catch (err) {
        if (!(err instanceof ErroreTorneo)) throw err;
        errore.textContent = err.message;
        errore.hidden = false;
      }
    },
  }, el('h2', {}, titolo), ...contenuto, errore, el('div', { class: 'fine' },
    el('button', { type: 'button', class: 'bottone', onclick: () => d.close() }, 'Lascia stare'),
    el('button', { class: `bottone ${pericolo ? 'pericolo' : 'forte'}` }, conferma))));
  d.showModal();
}
const campo = (nome, etichetta, valore, extra = {}) => el('label', {}, etichetta, el('input', { name: nome, value: valore, autocomplete: 'off', required: true, ...extra }));

function leggiValori(t) {
  const v = String(t).replace(/−/g, '-').split(/[\s,;/]+/).filter(Boolean).map(Number);
  if (v.some((n) => !Number.isInteger(n))) throw new ErroreTorneo('Scrivi i punti come numeri interi separati da virgole, per esempio 10, 6, 3.');
  return [...new Set(v)];
}

// Le voci scivolano al loro posto, tranne quando si cambia scheda: lì si muove tutto insieme.
let cambioScheda = true;
function mostra(dove, nodi) {
  if (cambioScheda) return sincronizza(dove, nodi);
  scivola(() => [...dove.querySelectorAll(':scope > [data-id]')], () => sincronizza(dove, nodi));
}

// ── Punti ─────────────────────────────────────
function assegna(persona, punti, tasto) {
  const id = nuovoId();
  const g = stato.giochi.find((x) => x.id === gioco);
  if (esegui({ tipo: 'punti.assegna', id, persona: persona.id, gioco: g.id, punti })) {
    bolla(tasto, conSegno(punti), punti < 0);
    if (punti > 0) salta(tasto.closest('.voce').querySelector('.faccia'));
    avvisa(`${conSegno(punti)} a ${persona.nome}, ${g.nome}`, { testo: 'Annulla', azione: () => esegui({ tipo: 'punti.annulla', id }) });
  }
}

// Nei giochi senza punteggi fissi il numero si scrive direttamente nella riga.
function puntiLiberi(p) {
  return el('form', { class: 'libero', 'data-id': `libero-${gioco}`, onsubmit: (e) => {
    e.preventDefault();
    const casella = e.currentTarget.punti;
    const v = leggiValori(casella.value);
    if (v.length !== 1) return avvisa('Scrivi un solo numero.');
    assegna(p, v[0], casella);
    casella.value = '';
    casella.blur();
  } },
    el('input', { name: 'punti', inputmode: 'numeric', autocomplete: 'off', placeholder: 'Quanti?', 'aria-label': `Punti a ${p.nome}` }),
    el('button', { class: 'bottone', 'aria-label': `Assegna a ${p.nome}` }, 'Assegna'));
}
function altriPunti(p) {
  finestra(`Punti a ${p.nome}`, [campo('punti', 'Quanti punti? Con il meno davanti li togli.', '', { placeholder: '15 oppure -5' })], 'Assegna', (f) => {
    const v = leggiValori(f.get('punti'));
    if (v.length !== 1) throw new ErroreTorneo('Scrivi un solo numero.');
    return { tipo: 'punti.assegna', id: nuovoId(), persona: p.id, gioco, punti: v[0] };
  });
}

const vaiA = (scheda, testo) => el('button', { class: 'bottone forte', onclick: () => apri(scheda) }, testo);

function disegnaPunti() {
  const dove = $('punti');
  if (!stato.persone.length) return mostra(dove, [el('p', { class: 'vuoto' }, 'Per cominciare servono le persone che giocano e almeno un gioco.'), vaiA('persone', 'Aggiungi le persone')]);
  if (!stato.giochi.length) return mostra(dove, [el('p', { class: 'vuoto' }, 'Le persone ci sono. Ora aggiungi il primo gioco e quanti punti può dare.'), vaiA('giochi', 'Aggiungi un gioco')]);
  if (!stato.giochi.some((g) => g.id === gioco)) gioco = stato.giochi[0].id;
  const g = stato.giochi.find((x) => x.id === gioco);
  const righe = new Map(classifica(stato).map((r) => [r.id, r]));
  const cucina = g.id === CENA && stato.cena;
  // Ordine fisso di iscrizione: i tasti non si spostano sotto il dito.
  mostra(dove, [
    el('h2', {}, 'A che gioco state giocando?'),
    el('div', { class: 'scelta' }, ...stato.giochi.map((x) => el('button', { 'aria-pressed': String(x.id === gioco), onclick: () => { gioco = x.id; disegna(); } }, x.nome))),
    ...(cucina ? sezioneCena(cucina) : stato.persone.map((p, i) => {
      const r = righe.get(p.id);
      return el('div', { class: 'voce', 'data-id': p.id },
        el('div', { class: 'capo' }, faccia(p, i), el('div', {}, el('b', { class: 'taglia' }, p.nome), el('span', { class: 'nota' }, `${numero(r.perGioco[gioco] || 0)} qui, ${numero(r.totale)} in tutto`))),
        el('div', { class: 'tasti' },
          g.valori.length ? '' : puntiLiberi(p),
          ...g.valori.map((v) => el('button', { class: 'bottone', 'aria-label': `${conSegno(v)} a ${p.nome}`, onclick: (e) => assegna(p, v, e.currentTarget) }, conSegno(v))),
          el('button', { class: 'bottone altro', 'aria-label': `Altri punti a ${p.nome}`, onclick: () => altriPunti(p) }, 'Altro')));
    })),
    sezioneFine(),
  ]);
}

// ── Fine del torneo ───────────────────────────
function sezioneFine() {
  const metti = (fine) => esegui({ tipo: 'torneo.fine', fine });
  const chiudi = () => finestra('Finire il torneo?', [
    el('p', {}, 'Entro una ventina di secondi sul tabellone compaiono il podio e il campione dell\'anno.'),
    el('p', {}, 'Controlla di aver assegnato tutti i punti. Se serve, poi puoi riaprirlo.'),
  ], 'Finisci il torneo', () => ({ tipo: 'torneo.fine', fine: 'finito' }));
  const [testo, ...tasti] = {
    mano: ['Il torneo non scade a mezzanotte. Il podio compare solo quando lo finisci tu.',
      el('button', { class: 'bottone forte largo', onclick: chiudi }, 'Finisci il torneo'),
      el('button', { class: 'bottone', onclick: () => metti('mezzanotte') }, 'Fallo finire a mezzanotte')],
    finito: ['Il torneo è finito: sul tabellone ci sono il podio e il campione.',
      el('button', { class: 'bottone', onclick: () => metti('mano') }, 'Riapri il torneo')],
  }[stato.fine] || ['A mezzanotte il torneo finisce da solo e compare il podio.',
    el('button', { class: 'bottone forte largo', onclick: () => metti('mano') }, 'Proroga oltre la mezzanotte'),
    el('button', { class: 'bottone', onclick: chiudi }, 'Finisci adesso')];
  return el('div', { class: 'modulo fine', 'data-id': 'fine' }, el('h2', {}, 'Fine del torneo'), el('p', {}, testo), ...tasti);
}

// ── Gara di cucina ────────────────────────────
const media = (n) => n.toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 2 });

function sezioneCena(cena) {
  const inSquadra = (q) => stato.persone.filter((p) => cena.membri[p.id] === q.id);
  if (cena.fase === 'squadre') {
    return [
      el('div', { class: 'modulo cena' },
        el('p', {}, 'Tocca la portata che ha cucinato ognuno. Chi non ha cucinato lascialo senza: può votare tutti i piatti.'),
        el('div', { class: 'conti' }, ...SQUADRE.map((q) => el('span', {}, el('b', {}, String(inSquadra(q).length)), q.nome))),
        el('button', { class: 'bottone forte largo', onclick: () => esegui({ tipo: 'cena.avvia' }) }, 'Fai partire la votazione')),
      ...stato.persone.map((p, i) => el('div', { class: 'voce', 'data-id': p.id },
        el('div', { class: 'capo' }, faccia(p, i), el('div', {}, el('b', { class: 'taglia' }, p.nome), el('span', { class: 'nota' }, p.registrato ? 'Può votare dal telefono' : 'Per votare deve registrarsi con il QR'))),
        el('div', { class: 'portate', role: 'group', 'aria-label': `Squadra di ${p.nome}` }, ...SQUADRE.map((q) => {
          const suo = cena.membri[p.id] === q.id;
          return el('button', { 'aria-pressed': String(suo), 'aria-label': `${p.nome}: ${q.nome}`, onclick: () => esegui({ tipo: 'cena.assegna', persona: p.id, squadra: suo ? null : q.id }) }, q.nome);
        })))),
    ];
  }
  if (cena.fase === 'voto') {
    const votanti = new Set(cena.votanti);
    const mancano = stato.persone.filter((p) => !votanti.has(p.id));
    return [
      el('div', { class: 'modulo cena' },
        el('p', { class: 'grosso' }, `${votanti.size} su ${stato.persone.length}`),
        el('p', { class: 'centro' }, mancano.length ? 'hanno votato. Il numero si aggiorna da solo.' : 'Hanno votato tutti!'),
        el('button', { class: 'bottone forte largo', onclick: () => finestra('Chiudere la votazione?', [
          el('p', {}, mancano.length ? `Non hanno ancora votato: ${mancano.map((p) => p.nome).join(', ')}.` : 'Hanno votato tutti.'),
          el('p', {}, 'Il sito calcola la classifica e assegna subito i punti alle squadre.'),
        ], 'Chiudi e assegna', () => { subito({ tipo: 'cena.chiudi' }); return null; }) }, 'Chiudi e assegna i punti'),
        el('button', { class: 'bottone', onclick: () => esegui({ tipo: 'cena.ferma' }) }, 'Torna alle squadre')),
      ...mancano.map((p) => el('div', { class: 'riga', 'data-id': p.id }, faccia(p, stato.persone.indexOf(p)),
        el('div', { class: 'chi' }, el('b', {}, p.nome), el('div', { class: 'nota' }, p.registrato ? 'Deve ancora votare' : 'Non registrato: deve inquadrare il QR')))),
    ];
  }
  return [
    el('div', { class: 'modulo cena' },
      el('p', {}, 'Votazione chiusa, i punti sono in classifica.'),
      el('button', { class: 'bottone', onclick: () => finestra('Riaprire la votazione?', [el('p', {}, 'I punti della cena vengono tolti finché non la chiudi di nuovo. I voti già dati restano.')], 'Riapri', () => ({ tipo: 'cena.riapri' })) }, 'Riapri la votazione')),
    ...cena.risultati.map((r) => {
      const q = SQUADRE.find((x) => x.id === r.id);
      return el('div', { class: 'riga', 'data-id': `squadra-${r.id}` },
        el('b', { class: 'grosso' }, `${r.posto}º`),
        el('div', { class: 'chi' }, el('b', {}, q.nome), el('div', { class: 'nota' }, `${inSquadra(q).map((p) => p.nome).join(', ')}. Media ${media(r.media)} su ${r.voti} ${r.voti === 1 ? 'voto' : 'voti'}`)),
        el('b', { class: 'grosso' }, conSegno(r.punti)));
    }),
  ];
}

// Mentre si vota, il conto si aggiorna da solo.
setInterval(() => {
  if (!document.hidden && !$('pannello').hidden && scheda === 'punti' && gioco === CENA && stato.cena?.fase === 'voto') ricarica().catch(() => {});
}, 5000);

// ── Persone, giochi, storico ──────────────────
function modificaPersona(p) {
  finestra('Modifica persona', [
    campo('nome', 'Nome', p.nome, { maxlength: 30 }),
    p.registrato ? el('label', { class: 'spunta' }, el('input', { type: 'checkbox', name: 'libera' }), 'Ha dimenticato il PIN') : null,
    p.registrato ? el('p', { class: 'nota' }, 'Se lo spunti, può registrarsi di nuovo con questo nome dal QR. I punti restano.') : null,
  ].filter(Boolean), 'Salva', (f) => [
    { tipo: 'persona.rinomina', id: p.id, nome: f.get('nome') },
    ...(f.get('libera') ? [{ tipo: 'persona.libera', id: p.id }] : []),
  ]);
}

function disegnaPersone() {
  const righe = new Map(classifica(stato).map((r) => [r.id, r]));
  mostra($('elencoPersone'), stato.persone.map((p, i) => el('div', { class: 'riga', 'data-id': p.id },
    faccia(p, i),
    el('div', { class: 'chi' }, el('b', {}, p.nome), el('div', { class: 'nota' }, `${plurale(righe.get(p.id).totale)}${p.registrato ? ', registrato' : ''}`)),
    el('button', { class: 'bottone', 'aria-label': `Modifica ${p.nome}`, onclick: () => modificaPersona(p) }, 'Modifica'),
    el('button', { class: 'bottone', 'aria-label': `Togli ${p.nome}`, onclick: () => finestra(`Togliere ${p.nome}?`, [el('p', {}, 'Spariscono anche tutti i suoi punti. Non si può annullare.')], 'Togli', () => ({ tipo: 'persona.togli', id: p.id }), true) }, 'Togli'))));
}

function disegnaGiochi() {
  $('nuovaCena').hidden = Boolean(stato.cena);
  mostra($('elencoGiochi'), stato.giochi.map((g) => el('div', { class: 'riga', 'data-id': g.id },
    el('div', { class: 'chi' }, el('b', {}, g.nome), el('div', { class: 'nota num' }, g.valori.map(conSegno).join('  ') || 'Punti scritti a mano')),
    el('button', { class: 'bottone', 'aria-label': `Modifica ${g.nome}`, onclick: () => finestra('Modifica gioco', [
      campo('nome', 'Nome del gioco', g.nome, { maxlength: 30 }), campo('valori', 'Punti che può dare', g.valori.join(', ')),
      el('p', { class: 'nota' }, 'I punti già assegnati non cambiano.'),
    ], 'Salva', (f) => ({ tipo: 'gioco.modifica', id: g.id, nome: f.get('nome'), valori: leggiValori(f.get('valori')) })) }, 'Modifica'),
    el('button', { class: 'bottone', 'aria-label': `Togli ${g.nome}`, onclick: () => finestra(`Togliere ${g.nome}?`, [el('p', {}, 'Spariscono anche tutti i punti presi in questo gioco. Non si può annullare.')], 'Togli', () => ({ tipo: 'gioco.togli', id: g.id }), true) }, 'Togli'))));
}

const svuota = () => el('button', { class: 'bottone', onclick: () => finestra('Cancellare tutto?', [el('p', {}, 'Spariscono persone, giochi e punti, e il torneo riparte vuoto. Non si può annullare.')], 'Cancella tutto', () => ({ tipo: 'torneo.svuota' }), true) }, 'Cancella tutto');

function disegnaStorico() {
  const dove = $('storico');
  if (!stato.movimenti.length) {
    return mostra(dove, [
      el('p', { class: 'vuoto' }, 'Qui compaiono tutti i punti assegnati, dal più recente. Da qui puoi annullarli uno per uno.'),
      stato.persone.length || stato.giochi.length ? el('div', { class: 'zona' }, svuota()) : '',
    ]);
  }
  const nomi = new Map([...stato.persone, ...stato.giochi].map((x) => [x.id, x.nome]));
  mostra(dove, [
    ...stato.movimenti.toReversed().map((m) => el('div', { class: 'riga', 'data-id': m.id },
      el('div', { class: 'chi' }, el('b', {}, `${conSegno(m.punti)} a ${nomi.get(m.persona)}`), el('div', { class: 'nota' }, `${nomi.get(m.gioco)}, ${orario(m.ora)}`)),
      el('button', { class: 'bottone', 'aria-label': `Annulla ${conSegno(m.punti)} a ${nomi.get(m.persona)}`, onclick: () => esegui({ tipo: 'punti.annulla', id: m.id }) }, 'Annulla'))),
    el('div', { class: 'zona' }, el('button', { class: 'bottone', onclick: () => finestra('Azzerare tutti i punti?', [el('p', {}, 'Persone e giochi restano, i punti ripartono da zero. Non si può annullare.')], 'Azzera', () => ({ tipo: 'punti.azzera' }), true) }, 'Azzera i punti'), svuota()),
  ]);
}

const SCHEDE = { punti: disegnaPunti, persone: disegnaPersone, giochi: disegnaGiochi, storico: disegnaStorico };
let scheda = 'punti';
function apri(nome) {
  const ordine = Object.keys(SCHEDE);
  const verso = Math.sign(ordine.indexOf(nome) - ordine.indexOf(scheda));
  scheda = nome;
  cambioScheda = true;
  disegna();
  anima($(nome), [{ transform: `translateX(${verso * 48}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
  scrollTo(0, 0);
}
function disegna() {
  for (const b of $('schede').children) {
    const nome = b.getAttribute('aria-controls');
    b.setAttribute('aria-selected', String(nome === scheda));
    $(nome).hidden = nome !== scheda;
  }
  $('schede').style.setProperty('--i', Object.keys(SCHEDE).indexOf(scheda));
  SCHEDE[scheda]();
  cambioScheda = false;
}
$('schede').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) apri(b.getAttribute('aria-controls')); });

$('nuovaCena').addEventListener('click', () => esegui({ tipo: 'cena.crea' }));
$('modPersona').addEventListener('submit', (e) => {
  e.preventDefault();
  const nomi = e.target.nome.value.split(/[,;\n]/).map((n) => n.trim()).filter(Boolean);
  if (nomi.length && esegui(...nomi.map((nome) => ({ tipo: 'persona.aggiungi', id: nuovoId(), nome })))) {
    e.target.reset();
    e.target.nome.focus();
  }
});
$('modGioco').addEventListener('submit', (e) => {
  e.preventDefault();
  try {
    if (esegui({ tipo: 'gioco.aggiungi', id: nuovoId(), nome: e.target.nome.value, valori: leggiValori(e.target.valori.value) })) {
      e.target.reset();
      e.target.nome.focus();
    }
  } catch (err) { avvisa(err.message); }
});

// ── Accesso ───────────────────────────────────
function mostraAccesso(messaggio) {
  $('pannello').hidden = true;
  $('avviso').hidden = true;
  if ($('finestra').open) $('finestra').close();
  $('accesso').hidden = false;
  const p = $('modAccesso').querySelector('.errore');
  p.textContent = messaggio || '';
  p.hidden = !messaggio;
  if (messaggio) anima($('modAccesso'), [0, -10, 9, -7, 5, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 380 });
  $('modAccesso').password.focus();
}
async function entra() {
  const r = await chiama('modifica');
  salvato = r.stato;
  $('accesso').hidden = true;
  $('pannello').hidden = false;
  ricalcola();
  invia();
}
$('modAccesso').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const b = f.querySelector('button');
  b.disabled = true;
  try {
    await chiama('accesso', 'POST', { password: f.password.value });
    f.reset();
    await entra();
  } catch (err) {
    mostraAccesso(err.codice ? err.message : 'Connessione assente. Riprova.');
  } finally { b.disabled = false; }
});
$('esci').addEventListener('click', async () => {
  if (inAttesa.length) return avvisa('Aspetta un attimo, sto ancora salvando.');
  try { await chiama('accesso', 'DELETE'); location.href = '/'; } catch { avvisa('Uscita non riuscita. Riprova.'); }
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !$('pannello').hidden) ricarica().catch((err) => { if (err.codice === 401) mostraAccesso(); });
});

try {
  if ((await chiama('accesso')).dentro) await entra(); else mostraAccesso();
} catch { mostraAccesso('Non riesco a collegarmi. Riprova tra poco.'); }
