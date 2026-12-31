import { autenticato } from '../lib/accesso.js';
import { invito } from '../lib/invito.js';

// Il foglio da stampare, dalla gestione.
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!autenticato(req)) return res.status(401).json({ errore: 'Accesso richiesto.' });
  return res.status(200).json(await invito(req));
}
