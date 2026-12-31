import { readFile, writeFile, mkdir } from 'node:fs/promises';
import {
  get, put, BlobPreconditionFailedError,
} from '@vercel/blob';
import { statoVuoto } from '../public/torneo.js';

// Online: un file JSON in un archivio Vercel Blob privato.
// In locale (server.js imposta TORNEO_FILE): un file su disco.
const NOME = 'torneo.json';
const locale = () => process.env.TORNEO_FILE;

async function leggiVersione() {
  if (locale()) {
    try {
      return { stato: JSON.parse(await readFile(locale(), 'utf8')) };
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
      return { stato: statoVuoto() };
    }
  }
  // useCache: false, altrimenti la CDN può restituire punteggi vecchi.
  // Senza compressione: sopra una certa dimensione la CDN comprime e trasforma
  // l'etag in "debole" (W/"..."), che put({ ifMatch }) rifiuta sempre.
  const r = await get(NOME, { access: 'private', useCache: false, headers: { 'accept-encoding': 'identity' } });
  if (!r) return { stato: statoVuoto(), etag: null };
  return { stato: await new Response(r.stream).json(), etag: r.blob.etag.replace(/^W\//, '') };
}

async function scrivi(stato, etag) {
  const testo = JSON.stringify(stato);
  if (locale()) {
    await mkdir(new URL('.', `file://${locale()}`), { recursive: true });
    return writeFile(locale(), testo);
  }
  return put(NOME, testo, {
    access: 'private',
    contentType: 'application/json',
    cacheControlMaxAge: 60,
    ...(etag ? { allowOverwrite: true, ifMatch: etag } : { allowOverwrite: false }),
  });
}

export const leggi = async () => (await leggiVersione()).stato;

// Le scritture di questo processo vanno in fila; tra processi diversi, online,
// decide l'etag.
let fila = Promise.resolve();

export function aggiorna(modifica) {
  const turno = fila.then(() => aggiornaConVersione(modifica));
  fila = turno.catch(() => {});
  return turno;
}

// Se un altro telefono ha scritto nel frattempo, si rilegge e si riprova:
// così nessuno dei due perde i punti.
async function aggiornaConVersione(modifica) {
  for (let tentativo = 0; ; tentativo++) {
    const { stato, etag } = await leggiVersione();
    const nuovo = modifica(stato);
    if (nuovo === stato) return stato;
    try {
      await scrivi(nuovo, etag);
      return nuovo;
    } catch (err) {
      const conflitto = err instanceof BlobPreconditionFailedError
        || (etag === null && /already exists/i.test(err.message));
      if (!conflitto || tentativo >= 20) throw err;
      // Quando si vota arrivano tutti insieme: attese a caso, così si sparpagliano.
      await new Promise((r) => setTimeout(r, 40 + Math.random() * 350));
    }
  }
}
