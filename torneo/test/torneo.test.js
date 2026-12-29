import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applica, classifica, statoVuoto } from '../public/torneo.js';

const base = [
  { tipo: 'persona.aggiungi', id: 'a', nome: 'Anna' },
  { tipo: 'persona.aggiungi', id: 'b', nome: 'Bruno' },
  { tipo: 'persona.aggiungi', id: 'c', nome: 'Carla' },
  { tipo: 'gioco.aggiungi', id: 'g', nome: 'Freccette', valori: [10, 5] },
  { tipo: 'gioco.aggiungi', id: 'h', nome: 'Quiz', valori: [3] },
];
const fai = (...ops) => ops.reduce((s, o) => applica(s, o, 1), statoVuoto());
const punti = (id, persona, gioco, n) => ({ tipo: 'punti.assegna', id, persona, gioco, punti: n });

test('somma i punti e gestisce i pari merito', () => {
  const s = fai(...base, punti('1', 'a', 'g', 10), punti('2', 'b', 'g', 5), punti('3', 'b', 'h', 5), punti('4', 'c', 'h', -2));
  assert.deepEqual(classifica(s).map((r) => [r.nome, r.totale, r.posto]), [['Anna', 10, 1], ['Bruno', 10, 1], ['Carla', -2, 3]]);
  assert.deepEqual(classifica(s)[1].perGioco, { g: 5, h: 5 });
});

test('una richiesta ripetuta non vale doppio', () => {
  const s = fai(...base, punti('1', 'a', 'g', 10), punti('1', 'a', 'g', 10));
  assert.equal(classifica(s)[0].totale, 10);
});

test('annulla e cancellazioni tolgono i punti giusti', () => {
  const s = fai(...base, punti('1', 'a', 'g', 10), punti('2', 'a', 'h', 3), punti('3', 'b', 'h', 3));
  assert.equal(classifica(applica(s, { tipo: 'punti.annulla', id: '1' }))[0].totale, 3);
  assert.deepEqual(applica(s, { tipo: 'gioco.togli', id: 'h' }).movimenti.map((m) => m.id), ['1']);
  assert.deepEqual(applica(s, { tipo: 'persona.togli', id: 'a' }).movimenti.map((m) => m.id), ['3']);
});

test('svuota riporta il torneo a zero', () => {
  assert.deepEqual(applica(fai(...base, punti('1', 'a', 'g', 10)), { tipo: 'torneo.svuota' }), statoVuoto());
});

test('rifiuta dati sbagliati', () => {
  const s = fai(...base);
  for (const op of [
    { tipo: 'persona.aggiungi', id: 'z', nome: ' anna ' }, { tipo: 'persona.aggiungi', id: 'z', nome: '  ' },
    { tipo: 'gioco.aggiungi', id: 'z', nome: 'X', valori: [] }, punti('9', 'a', 'g', 1.5), punti('9', 'a', 'g', 0),
    punti('9', 'nessuno', 'g', 1), punti('9', 'a', 'nessuno', 1), punti('<b>', 'a', 'g', 1),
    { tipo: 'toString' }, { tipo: '__proto__' }, null,
  ]) assert.throws(() => applica(s, op), /./, JSON.stringify(op));
});

test('API: solo chi ha la password modifica, e le scritture insieme non si perdono', async (t) => {
  process.env.TORNEO_FILE = join(await mkdtemp(join(tmpdir(), 'torneo-')), 'x', 'torneo.json');
  process.env.TORNEO_PASSWORD = 'giusta';
  const { server } = await import('../server.js');
  await new Promise((r) => server.listen(0, r));
  t.after(() => server.close());
  const u = `http://localhost:${server.address().port}/api/`;
  const invia = (dove, corpo, cookie = '') => fetch(u + dove, { method: 'POST', headers: { 'Content-Type': 'application/json', cookie }, body: JSON.stringify(corpo) });

  assert.equal((await invia('modifica', { operazioni: base })).status, 401);
  assert.equal((await invia('modifica', { operazioni: base }, 'torneo=9999999999.falso')).status, 401);
  assert.equal((await invia('accesso', { password: 'sbagliata' })).status, 401);
  const ok = await invia('accesso', { password: 'giusta' });
  const cookie = ok.headers.get('set-cookie').split(';')[0];
  assert.match(ok.headers.get('set-cookie'), /HttpOnly/);

  const r = await (await invia('modifica', { operazioni: [...base, base[0], { ...base[0], id: 'q' }] }, cookie)).json();
  assert.equal(r.stato.persone.length, 3);
  assert.equal(r.errori.length, 1);
  await Promise.all(Array.from({ length: 20 }, (_, i) => invia('modifica', { operazioni: [punti(`m${i}`, 'a', 'g', 1)] }, cookie)));
  const s = await (await fetch(`${u}torneo`)).json();
  assert.equal(classifica(s)[0].totale, 20);
});

test('le faccine disegnate corrispondono alle varianti accettate', async () => {
  const { VARIANTI } = await import('../public/torneo.js');
  const { COLORI, OCCHI, BOCCHE, EXTRA } = await import('../public/comune.js');
  assert.deepEqual(VARIANTI, { colore: COLORI.length, occhi: OCCHI.length, bocca: BOCCHE.length, extra: EXTRA.length });
});

test('gli invitati: registrazione, ritorno, PIN dimenticato', async (t) => {
  process.env.TORNEO_FILE = join(await mkdtemp(join(tmpdir(), 'torneo-')), 'torneo.json');
  process.env.TORNEO_CODICE = 'ABCDE';
  const { createServer } = await import('node:http');
  const { server: vero } = await import('../server.js');
  const server = createServer((a, b) => vero.emit('request', a, b));
  await new Promise((r) => server.listen(0, r));
  t.after(() => server.close());
  const u = `http://localhost:${server.address().port}/api/`;
  const invia = (dove, corpo, cookie = '') => fetch(u + dove, { method: 'POST', headers: { 'Content-Type': 'application/json', cookie }, body: JSON.stringify(corpo) });
  const biscotto = (r) => r.headers.get('set-cookie').split(';')[0];
  const avatar = { colore: 1, occhi: 2, bocca: 3, extra: 4 };
  const reg = (extra) => invia('giocatore', { azione: 'registra', codice: 'abcde', pin: '1234', avatar, ...extra });

  const capo = biscotto(await invia('accesso', { password: process.env.TORNEO_PASSWORD }));
  await invia('modifica', { operazioni: [...base, punti('1', 'a', 'g', 10)] }, capo);

  assert.equal((await fetch(`${u}invito`)).status, 401);
  assert.equal((await (await fetch(`${u}invito`, { headers: { cookie: capo } })).json()).codice, 'ABCDE');
  assert.equal((await reg({ nome: 'Zoe', codice: 'XXXXX' })).status, 403);
  assert.equal((await reg({ nome: 'Zoe', pin: '12' })).status, 400);
  assert.equal((await reg({ nome: 'Zoe', avatar: { ...avatar, extra: 99 } })).status, 400);

  const zoe = await reg({ nome: 'Zoe' });
  assert.equal(zoe.status, 200);
  const chi = async (cookie) => (await (await fetch(`${u}giocatore`, { headers: { cookie } })).json()).profilo;
  assert.equal((await chi(biscotto(zoe))).nome, 'Zoe');
  assert.equal(await chi('giocatore=a.falso'), null);
  // Il cookie di un invitato non apre la gestione.
  assert.equal((await invia('modifica', { operazioni: base }, biscotto(zoe))).status, 401);

  assert.equal((await reg({ nome: 'zoe', pin: '9999' })).status, 400);
  assert.equal((await invia('giocatore', { azione: 'entra', nome: ' ZOE ', pin: '1234' })).status, 200);
  assert.equal((await invia('giocatore', { azione: 'entra', nome: 'Zoe', pin: '0000' })).status, 403);
  assert.equal((await invia('giocatore', { azione: 'entra', nome: 'Bruno', pin: 'undefined' })).status, 403);

  // Anna era già in lista: registrandosi ritrova i suoi punti, senza doppioni.
  const anna = await (await reg({ nome: 'anna' })).json();
  assert.deepEqual([anna.profilo.id, anna.profilo.totale], ['a', 10]);

  // PIN dimenticato: dopo lo sblocco ne sceglie un altro e tiene i punti.
  await invia('modifica', { operazioni: [{ tipo: 'persona.libera', id: 'a' }] }, capo);
  assert.equal((await invia('giocatore', { azione: 'entra', nome: 'Anna', pin: '1234' })).status, 403);
  assert.equal((await (await reg({ nome: 'Anna', pin: '7777' })).json()).profilo.totale, 10);

  // Le impronte dei PIN non escono mai.
  for (const [dove, cookie] of [['torneo', ''], ['modifica', capo]]) {
    assert.doesNotMatch(await (await fetch(u + dove, { headers: { cookie } })).text(), /accessi/);
  }

  // Dieci persone insieme: nessuna si perde.
  await Promise.all(Array.from({ length: 10 }, (_, i) => reg({ nome: `Ospite ${i}` })));
  assert.equal((await (await fetch(`${u}torneo`)).json()).persone.length, 14);
});
