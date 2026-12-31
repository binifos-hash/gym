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
  // Nessun punteggio: il numero si scrive ogni volta.
  if (!Array.isArray(v) || v.length > 12) {
    throw new ErroreTorneo('Massimo 12 punteggi per gioco.');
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

// ── Gara di cucina ────────────────────────────
// Un gioco speciale: quattro squadre, una portata a testa, votano gli invitati
// dal telefono. Vive in stato.cena; i voti stanno in stato.voti, che non esce
// mai dal server. I punti finali sono movimenti normali, quindi annullabili.
export const CENA = 'cena';
export const SQUADRE = [
  { id: 'antipasti', nome: 'Antipasti' },
  { id: 'primo', nome: 'Primo' },
  { id: 'secondo', nome: 'Secondo' },
  { id: 'dolce', nome: 'Dolce' },
];
const cenaVuota = () => ({ fase: 'squadre', membri: {} });
const movimentoCena = (persona) => `cena-${persona}`;
const senzaPuntiCena = (s) => s.movimenti.filter((m) => m.id !== movimentoCena(m.persona));

export const daVotare = (stato, id) => SQUADRE.filter((q) => stato.cena.membri[id] !== q.id);
export const haVotato = (stato, id) => daVotare(stato, id).every((q) => Number.isInteger(stato.voti?.[id]?.[q.id]));

function cenaIn(s, ...fasi) {
  if (!s.cena) throw new ErroreTorneo('La gara di cucina non è tra i giochi.');
  if (!fasi.includes(s.cena.fase)) throw new ErroreTorneo('La gara di cucina è già andata avanti. Ricarica la pagina.');
  return s.cena;
}

export function votaCena(s, id, voti) {
  if (s.cena?.fase !== 'voto') throw new ErroreTorneo('La votazione è chiusa.');
  if (!s.persone.some((p) => p.id === id)) throw new ErroreTorneo('Non sei più nel torneo. Registrati di nuovo.');
  const puliti = {};
  for (const q of daVotare(s, id)) {
    const v = voti?.[q.id];
    if (!Number.isInteger(v) || v < 0 || v > 5) throw new ErroreTorneo(`Manca il voto per ${q.nome}.`);
    puliti[q.id] = v;
  }
  return { ...s, voti: { ...s.voti, [id]: puliti } };
}

// Conta la media e non la somma: chi ha cucinato non si vota, quindi una
// squadra numerosa riceve meno voti di una piccola.
export function risultatiCena(s) {
  const valori = s.giochi.find((g) => g.id === CENA).valori;
  const righe = SQUADRE.map((q) => {
    const voti = s.persone
      .filter((p) => s.cena.membri[p.id] !== q.id)
      .map((p) => s.voti?.[p.id]?.[q.id])
      .filter(Number.isInteger);
    if (!voti.length) throw new ErroreTorneo(`Nessuno ha ancora votato per ${q.nome}.`);
    return { id: q.id, media: voti.reduce((a, b) => a + b, 0) / voti.length, voti: voti.length };
  });
  righe.sort((a, b) => b.media - a.media);
  righe.forEach((r, i) => {
    r.posto = i && righe[i - 1].media === r.media ? righe[i - 1].posto : i + 1;
    r.punti = valori[r.posto - 1] || 0;
  });
  return righe;
}

function senzaAccesso(s, id) {
  return senza(s.accessi, id);
}

function senza(oggetto, chiave) {
  const { [chiave]: _, ...resto } = oggetto || {};
  return resto;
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
      ...(s.cena ? {
        cena: { ...s.cena, membri: senza(s.cena.membri, o.id) },
        voti: senza(s.voti, o.id),
      } : {}),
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
    if (o.id === CENA && !valori.length) throw new ErroreTorneo('Indica i punti per le squadre, dalla prima alla quarta.');
    return { ...s, giochi: s.giochi.map((g) => (g.id === o.id ? { ...g, nome, valori } : g)) };
  },
  'gioco.togli'(s, o) {
    const { cena, voti, ...base } = s;
    return {
      ...(o.id === CENA ? base : s),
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
  'cena.crea'(s, o) {
    if (s.cena) return s;
    const gioco = { tipo: 'gioco.aggiungi', id: CENA, nome: o.nome ?? 'Gara di cucina', valori: [5, 3, 2, 1] };
    return { ...operazioni['gioco.aggiungi'](s, gioco), cena: cenaVuota(), voti: {} };
  },
  'cena.assegna'(s, o) {
    const cena = cenaIn(s, 'squadre');
    trova(s.persone, o.persona, PERSONA);
    const membri = senza(cena.membri, o.persona);
    if (o.squadra != null) membri[o.persona] = trova(SQUADRE, o.squadra, 'Squadra sconosciuta.').id;
    return { ...s, cena: { ...cena, membri } };
  },
  'cena.avvia'(s) {
    const cena = cenaIn(s, 'squadre');
    const presenti = new Set(Object.values(cena.membri));
    const vuota = SQUADRE.find((q) => !presenti.has(q.id));
    if (vuota) throw new ErroreTorneo(`Nella squadra ${vuota.nome} non c'è ancora nessuno.`);
    return { ...s, cena: { ...cena, fase: 'voto' } };
  },
  // Per correggere le squadre a votazione aperta: i voti già dati restano.
  'cena.ferma'(s) {
    return { ...s, cena: { ...cenaIn(s, 'voto'), fase: 'squadre' } };
  },
  'cena.chiudi'(s, o, ora) {
    if (s.cena?.fase === 'chiusa') return s;
    const cena = cenaIn(s, 'voto');
    const risultati = risultatiCena(s);
    const nuovi = s.persone.flatMap((p) => {
      const punti = risultati.find((r) => r.id === cena.membri[p.id])?.punti;
      return punti ? [{ id: movimentoCena(p.id), persona: p.id, gioco: CENA, punti, ora }] : [];
    });
    return { ...s, cena: { ...cena, fase: 'chiusa', risultati }, movimenti: [...senzaPuntiCena(s), ...nuovi] };
  },
  'cena.riapri'(s) {
    const { risultati, ...cena } = cenaIn(s, 'chiusa');
    return { ...s, cena: { ...cena, fase: 'voto' }, movimenti: senzaPuntiCena(s) };
  },
  'punti.annulla'(s, o) {
    return { ...s, movimenti: s.movimenti.filter((m) => m.id !== o.id) };
  },
  'punti.azzera'(s) {
    const cena = s.cena && { cena: { ...cenaVuota(), membri: s.cena.membri }, voti: {} };
    const fine = s.fine === 'finito' && { fine: 'mano' };
    return { ...s, movimenti: [], ...cena, ...fine };
  },
  // Quando escono podio e campione: 'mezzanotte' (o niente), 'mano' cioè solo
  // quando lo decide chi gestisce, 'finito' cioè adesso.
  'torneo.fine'(s, o) {
    if (!['mezzanotte', 'mano', 'finito'].includes(o.fine)) throw new ErroreTorneo('Richiesta non valida.');
    if (o.fine === 'finito' && !s.movimenti.length) throw new ErroreTorneo('Prima assegna i punti: senza, non c\'è un campione.');
    return { ...s, fine: o.fine };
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
