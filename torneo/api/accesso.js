import {
  autenticato, cookieAccesso, cookieUscita, passwordGiusta,
} from '../lib/accesso.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return res.status(200).json({ dentro: autenticato(req) });
  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', cookieUscita());
    return res.status(200).json({ dentro: false });
  }
  if (req.method !== 'POST') return res.status(405).json({ errore: 'Metodo non ammesso.' });
  if (!passwordGiusta(req.body?.password)) {
    // Rallenta chi prova password a raffica.
    await new Promise((r) => setTimeout(r, 1000));
    return res.status(401).json({ errore: 'Password sbagliata.' });
  }
  res.setHeader('Set-Cookie', cookieAccesso());
  return res.status(200).json({ dentro: true });
}
