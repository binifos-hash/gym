import { invito } from '../lib/invito.js';

// Il QR mostrato sul tabellone. È pubblico di proposito: chi vede il tabellone
// può iscriversi.
export default async function handler(req, res) {
  const { qr, link } = await invito(req);
  // Chi lo tocca invece di inquadrarlo arriva nello stesso posto.
  if (req.url.endsWith('?vai')) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Location', link);
    return res.status(302).end();
  }
  res.setHeader('Content-Type', 'image/svg+xml');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300');
  res.status(200).end(qr);
}
