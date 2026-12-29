import QRCode from 'qrcode';
import { autenticato } from '../lib/accesso.js';

// Il foglio da stampare. Riservato: chi vede il codice può iscriversi.
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!autenticato(req)) return res.status(401).json({ errore: 'Accesso richiesto.' });
  const codice = process.env.TORNEO_CODICE;
  const sito = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const indirizzo = sito ? `${sito}/entra` : `${req.headers.host}/entra`;
  // Il codice sta dopo il #: il telefono lo legge, i registri del server no.
  const link = `${sito ? 'https' : 'http'}://${indirizzo}#${codice}`;
  const qr = await QRCode.toString(link, { type: 'svg', errorCorrectionLevel: 'M', margin: 0, color: { dark: '#2c1a5e', light: '#ffffff' } });
  return res.status(200).json({ codice, indirizzo, link, qr });
}
