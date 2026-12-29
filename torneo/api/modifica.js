import { autenticato } from '../lib/accesso.js';
import { aggiorna, leggi } from '../lib/archivio.js';
import { pubblico } from '../lib/giocatori.js';
import { applica, ErroreTorneo } from '../public/torneo.js';

// Riservata a chi ha fatto l'accesso. GET: stato fresco, senza cache.
// POST { operazioni: [...] }: applica quelle valide e segnala le altre.
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!autenticato(req)) return res.status(401).json({ errore: 'Accesso richiesto.' });
  try {
    if (req.method === 'GET') return res.status(200).json({ stato: pubblico(await leggi()), errori: [] });
    if (req.method !== 'POST') return res.status(405).json({ errore: 'Metodo non ammesso.' });

    const operazioni = req.body?.operazioni;
    if (!Array.isArray(operazioni) || !operazioni.length || operazioni.length > 200) {
      return res.status(400).json({ errore: 'Richiesta non valida.' });
    }
    let errori;
    const ora = Date.now();
    const stato = await aggiorna((prima) => {
      errori = [];
      return operazioni.reduce((s, op) => {
        try {
          return applica(s, op, ora);
        } catch (err) {
          if (!(err instanceof ErroreTorneo)) throw err;
          errori.push(err.message);
          return s;
        }
      }, prima);
    });
    return res.status(200).json({ stato: pubblico(stato), errori });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ errore: 'Salvataggio non riuscito.' });
  }
}
