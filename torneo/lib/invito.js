import QRCode from 'qrcode';

// Il codice della festa e il QR che lo contiene, per il foglio e il tabellone.
export async function invito(req) {
  const codice = process.env.TORNEO_CODICE;
  const sito = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const indirizzo = `${sito || req.headers.host}/entra`;
  // Il codice sta dopo il #: il telefono lo legge, i registri del server no.
  const link = `${sito ? 'https' : 'http'}://${indirizzo}#${codice}`;
  const qr = await QRCode.toString(link, { type: 'svg', errorCorrectionLevel: 'M', margin: 0, color: { dark: '#2c1a5e', light: '#ffffff' } });
  return { codice, indirizzo, link, qr };
}
