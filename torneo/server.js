// Server di sviluppo: imita quel poco di Vercel che serve qui.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const RADICE = fileURLToPath(new URL('.', import.meta.url));
process.env.TORNEO_FILE ||= join(RADICE, 'dati', 'torneo.json');
process.env.TORNEO_PASSWORD ||= 'prova';
process.env.TORNEO_CODICE ||= 'PROVA';
process.env.TORNEO_SEGRETO ||= 'solo-in-locale';

const TIPI = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
};
const API = new Set(['torneo', 'accesso', 'modifica', 'giocatore', 'invito', 'qr']);

export const server = createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  res.status = (n) => { res.statusCode = n; return res; };
  res.json = (o) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
  const api = pathname.match(/^\/api\/(\w+)$/)?.[1];
  if (API.has(api)) {
    let corpo = '';
    for await (const c of req) corpo += c;
    try { req.body = corpo ? JSON.parse(corpo) : undefined; } catch { return res.status(400).json({ errore: 'JSON non valido' }); }
    return (await import(`./api/${api}.js`)).default(req, res);
  }
  let file = normalize(pathname === '/' ? '/index.html' : pathname);
  if (!extname(file)) file += '.html';
  try {
    const dati = await readFile(join(RADICE, 'public', file));
    res.setHeader('Content-Type', TIPI[extname(file)] || 'application/octet-stream');
    res.end(dati);
  } catch {
    res.status(404).end('Non trovato');
  }
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const porta = process.env.PORT || 4800;
  server.listen(porta, () => console.log(`http://localhost:${porta}  ·  gestione: /gestione (password: ${process.env.TORNEO_PASSWORD})`));
}
