import {
  codiceGiusto, cookieGiocatore, cookieGiocatoreUscita, giocatore,
} from '../lib/accesso.js';
import { aggiorna, leggi } from '../lib/archivio.js';
import {
  cambiaFaccina, entra, profilo, registra, schedaCena,
} from '../lib/giocatori.js';
import { ErroreTorneo, votaCena } from '../public/torneo.js';

const attesa = () => new Promise((r) => setTimeout(r, 1000));

// L'account degli invitati. GET: chi sono. POST: registra, entra, faccina. DELETE: esci.
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const io = giocatore(req);
    if (req.method === 'GET') {
      const stato = io && await leggi();
      return res.status(200).json(io ? { profilo: profilo(stato, io), cena: schedaCena(stato, io) } : { profilo: null });
    }
    if (req.method === 'DELETE') {
      res.setHeader('Set-Cookie', cookieGiocatoreUscita());
      return res.status(200).json({ profilo: null });
    }
    if (req.method !== 'POST') return res.status(405).json({ errore: 'Metodo non ammesso.' });

    const dati = req.body || {};
    if (dati.azione === 'registra') {
      if (!codiceGiusto(dati.codice)) {
        await attesa();
        return res.status(403).json({ errore: 'Il codice non è giusto. È scritto sotto il QR.', campo: 'codice' });
      }
      let id;
      const stato = await aggiorna((prima) => {
        const r = registra(prima, dati);
        id = r.id;
        return r.stato;
      });
      res.setHeader('Set-Cookie', cookieGiocatore(id));
      return res.status(200).json({ profilo: profilo(stato, id) });
    }
    if (dati.azione === 'entra') {
      const stato = await leggi();
      const id = entra(stato, dati);
      if (!id) {
        await attesa();
        return res.status(403).json({ errore: 'Nome o PIN sbagliati.', campo: 'pin' });
      }
      res.setHeader('Set-Cookie', cookieGiocatore(id));
      return res.status(200).json({ profilo: profilo(stato, id) });
    }
    if (dati.azione === 'faccina') {
      if (!io) return res.status(401).json({ errore: 'Prima devi entrare.' });
      const stato = await aggiorna((prima) => cambiaFaccina(prima, io, dati.avatar));
      return res.status(200).json({ profilo: profilo(stato, io) });
    }
    if (dati.azione === 'vota') {
      if (!io) return res.status(401).json({ errore: 'Prima devi entrare.' });
      const stato = await aggiorna((prima) => votaCena(prima, io, dati.voti));
      return res.status(200).json({ cena: schedaCena(stato, io) });
    }
    return res.status(400).json({ errore: 'Richiesta non valida.' });
  } catch (err) {
    if (err instanceof ErroreTorneo) return res.status(400).json({ errore: err.message });
    console.error(err);
    return res.status(500).json({ errore: 'Qualcosa non ha funzionato. Riprova.' });
  }
}
