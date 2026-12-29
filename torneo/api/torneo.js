import { leggi } from '../lib/archivio.js';
import { pubblico } from '../lib/giocatori.js';

// Tabellone pubblico. La CDN tiene la risposta qualche secondo: con tanti
// telefoni collegati l'archivio viene letto una volta sola.
export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ errore: 'Metodo non ammesso.' });
  try {
    const stato = pubblico(await leggi());
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=8');
    res.status(200).json(stato);
  } catch (err) {
    console.error(err);
    res.setHeader('Cache-Control', 'no-store');
    res.status(500).json({ errore: 'Non riesco a leggere i punteggi.' });
  }
}
