import { createHmac, randomUUID } from 'node:crypto';
import {
  applica, avatarValido, classifica, ErroreTorneo, stessoNome,
} from '../public/torneo.js';

// Gli invitati. Le impronte dei PIN stanno in stato.accessi, che non esce mai
// dal server: ogni risposta passa da pubblico().
export function pubblico({ accessi, ...stato }) {
  return stato;
}

const impronta = (id, pin) => createHmac('sha256', process.env.TORNEO_SEGRETO).update(`pin:${id}:${pin}`).digest('base64url');

function pinValido(pin) {
  if (typeof pin !== 'string' || !/^\d{4}$/.test(pin)) throw new ErroreTorneo('Il PIN deve essere di 4 cifre.');
  return pin;
}

const cerca = (stato, nome) => stato.persone.find((p) => stessoNome(p.nome, String(nome ?? '').trim().replace(/\s+/g, ' ')));

const collega = (stato, id, pin, avatar) => ({
  ...stato,
  persone: stato.persone.map((p) => (p.id === id ? { ...p, avatar, registrato: true } : p)),
  accessi: { ...stato.accessi, [id]: impronta(id, pin) },
});

// Restituisce { stato, id }. Tre casi: nome nuovo; nome già messo in lista
// dall'organizzatore ma ancora di nessuno; nome già preso.
export function registra(stato, { nome, pin, avatar }) {
  pinValido(pin);
  const faccina = avatarValido(avatar);
  const gia = cerca(stato, nome);
  if (gia?.registrato) {
    if (stato.accessi?.[gia.id] === impronta(gia.id, pin)) return { stato, id: gia.id };
    throw new ErroreTorneo(`${gia.nome} c'è già. Se sei tu, entra con il tuo PIN. Altrimenti aggiungi l'iniziale del cognome.`);
  }
  if (gia) return { stato: collega(stato, gia.id, pin, faccina), id: gia.id };
  const id = randomUUID();
  return { stato: collega(applica(stato, { tipo: 'persona.aggiungi', id, nome }), id, pin, faccina), id };
}

export function entra(stato, { nome, pin }) {
  const p = cerca(stato, nome);
  return p?.registrato && stato.accessi?.[p.id] === impronta(p.id, String(pin)) ? p.id : null;
}

export function cambiaFaccina(stato, id, avatar) {
  const faccina = avatarValido(avatar);
  if (!stato.persone.some((p) => p.id === id)) throw new ErroreTorneo('Non sei più nel torneo. Registrati di nuovo.');
  return { ...stato, persone: stato.persone.map((p) => (p.id === id ? { ...p, avatar: faccina } : p)) };
}

export function profilo(stato, id) {
  const indice = stato.persone.findIndex((p) => p.id === id);
  if (indice < 0) return null;
  const { nome, avatar, totale, posto } = classifica(stato).find((r) => r.id === id);
  return { id, indice, nome, avatar, totale, posto, iniziato: stato.movimenti.length > 0, persone: stato.persone.length };
}
