// Regole del torneo. Usate sia dal server (che decide) sia dal pannello
// (che mostra subito il risultato senza aspettare la rete).
//
// Lo stato non contiene totali: ogni assegnazione è un movimento, e i totali
// si ricavano sommandoli. Così ogni punto si può ritrovare e annullare.

export const statoVuoto = () => ({ persone: [], giochi: [], movimenti: [] });

export class ErroreTorneo extends Error {}

const MAX_MOVIMENTI = 5000;
const ID = /^[A-Za-z0-9-]{1,40}$/;

function testo(v, cosa, max = 40) {
  const t = typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '';
  if (!t) throw new ErroreTorneo(`Scrivi ${cosa}.`);
  if (t.length > max) throw new ErroreTorneo(`Massimo ${max} caratteri per ${cosa}.`);
  return t;
}

function identificativo(v) {
  if (typeof v !== 'string' || !ID.test(v)) throw new ErroreTorneo('Richiesta non valida.');
  return v;
}

function puntiValidi(v) {
  if (!Number.isInteger(v) || v === 0 || Math.abs(v) > 9999) {
    throw new ErroreTorneo('I punti devono essere un numero intero tra 1 e 9999, anche negativo.');
  }
  return v;
}

function valoriValidi(v) {
  if (!Array.isArray(v) || !v.length || v.length > 12) {
    throw new ErroreTorneo('Indica da 1 a 12 punteggi per il gioco.');
  }
  return v.map(puntiValidi);
}

export const stessoNome = (a, b) => a.localeCompare(b, 'it', { sensitivity: 'base' }) === 0;

function nomeLibero(lista, nome, id) {
  if (lista.some((x) => x.id !== id && stessoNome(x.nome, nome))) {
    throw new ErroreTorneo(`"${nome}" c'è già.`);
  }
}

// Quante varianti ha ogni pezzo della faccina. I disegni sono in comune.js.
export const VARIANTI = { colore: 12, occhi: 8, bocca: 8, extra: 6 };

export function avatarValido(a) {
  const pulito = {};
  for (const [pezzo, quante] of Object.entries(VARIANTI)) {
    const v = a?.[pezzo];
    if (!Number.isInteger(v) || v < 0 || v >= quante) throw new ErroreTorneo('Faccina non valida.');
    pulito[pezzo] = v;
  }
  return pulito;
}

function senzaAccesso(s, id) {
  const { [id]: _, ...accessi } = s.accessi || {};
  return accessi;
}

function trova(lista, id, messaggio) {
  const x = lista.find((y) => y.id === id);
  if (!x) throw new ErroreTorneo(messaggio);
  return x;
}

const PERSONA = 'Questa persona non è più nel torneo.';
const GIOCO = 'Questo gioco non è più nel torneo.';

// Ogni operazione restituisce uno stato nuovo. Quelle che creano qualcosa
// portano un id scelto dal client: se la rete le ripete, non valgono doppio.
const operazioni = {
  'persona.aggiungi'(s, o) {
    const id = identificativo(o.id);
    if (s.persone.some((p) => p.id === id)) return s;
    if (s.persone.length >= 100) throw new ErroreTorneo('Massimo 100 persone.');
    const nome = testo(o.nome, 'il nome della persona', 30);
    nomeLibero(s.persone, nome, id);
    return { ...s, persone: [...s.persone, { id, nome }] };
  },
  'persona.rinomina'(s, o) {
    trova(s.persone, o.id, PERSONA);
    const nome = testo(o.nome, 'il nome della persona', 30);
    nomeLibero(s.persone, nome, o.id);
    return { ...s, persone: s.persone.map((p) => (p.id === o.id ? { ...p, nome } : p)) };
  },
  'persona.togli'(s, o) {
    return {
      ...s,
      accessi: senzaAccesso(s, o.id),
      persone: s.persone.filter((p) => p.id !== o.id),
      movimenti: s.movimenti.filter((m) => m.persona !== o.id),
    };
  },
  // PIN dimenticato: chi si registra di nuovo con questo nome ritrova i suoi punti.
  'persona.libera'(s, o) {
    trova(s.persone, o.id, PERSONA);
    return {
      ...s,
      accessi: senzaAccesso(s, o.id),
      persone: s.persone.map((p) => (p.id === o.id ? { ...p, registrato: false } : p)),
    };
  },
  'gioco.aggiungi'(s, o) {
    const id = identificativo(o.id);
    if (s.giochi.some((g) => g.id === id)) return s;
    if (s.giochi.length >= 50) throw new ErroreTorneo('Massimo 50 giochi.');
    const nome = testo(o.nome, 'il nome del gioco', 30);
    nomeLibero(s.giochi, nome, id);
    return { ...s, giochi: [...s.giochi, { id, nome, valori: valoriValidi(o.valori) }] };
  },
  'gioco.modifica'(s, o) {
    trova(s.giochi, o.id, GIOCO);
    const nome = testo(o.nome, 'il nome del gioco', 30);
    nomeLibero(s.giochi, nome, o.id);
    const valori = valoriValidi(o.valori);
    return { ...s, giochi: s.giochi.map((g) => (g.id === o.id ? { ...g, nome, valori } : g)) };
  },
  'gioco.togli'(s, o) {
    return {
      ...s,
      giochi: s.giochi.filter((g) => g.id !== o.id),
      movimenti: s.movimenti.filter((m) => m.gioco !== o.id),
    };
  },
  'punti.assegna'(s, o, ora) {
    const id = identificativo(o.id);
    if (s.movimenti.some((m) => m.id === id)) return s;
    trova(s.persone, o.persona, PERSONA);
    trova(s.giochi, o.gioco, GIOCO);
    if (s.movimenti.length >= MAX_MOVIMENTI) throw new ErroreTorneo('Lo storico è pieno.');
    const m = { id, persona: o.persona, gioco: o.gioco, punti: puntiValidi(o.punti), ora };
    return { ...s, movimenti: [...s.movimenti, m] };
  },
  'punti.annulla'(s, o) {
    return { ...s, movimenti: s.movimenti.filter((m) => m.id !== o.id) };
  },
  'punti.azzera'(s) {
    return { ...s, movimenti: [] };
  },
  'torneo.svuota': () => statoVuoto(),
};

export function applica(stato, op, ora = Date.now()) {
  const f = op && Object.hasOwn(operazioni, op.tipo) ? operazioni[op.tipo] : null;
  if (!f) throw new ErroreTorneo('Operazione sconosciuta.');
  return f(stato, op, ora);
}

// Classifica con i pari merito: 1, 1, 3.
export function classifica(stato) {
  const righe = stato.persone.map((p) => ({ ...p, totale: 0, perGioco: {} }));
  const indice = new Map(righe.map((r) => [r.id, r]));
  for (const m of stato.movimenti) {
    const r = indice.get(m.persona);
    if (!r) continue;
    r.totale += m.punti;
    r.perGioco[m.gioco] = (r.perGioco[m.gioco] || 0) + m.punti;
  }
  righe.sort((a, b) => b.totale - a.totale || a.nome.localeCompare(b.nome, 'it'));
  righe.forEach((r, i) => {
    r.posto = i && righe[i - 1].totale === r.totale ? righe[i - 1].posto : i + 1;
  });
  return righe;
}
