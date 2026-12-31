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
    { tipo: 'gioco.aggiungi', id: 'z', nome: 'X' }, punti('9', 'a', 'g', 1.5), punti('9', 'a', 'g', 0),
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

test('gara di cucina: squadre, voto, media, punti, riapertura', async () => {
  const { votaCena, haVotato } = await import('../public/torneo.js');
  const { pubblico, schedaCena } = await import('../lib/giocatori.js');
  const chi = ['a', 'b', 'c', 'd', 'e', 'f'];
  let s = chi.reduce((x, id) => applica(x, { tipo: 'persona.aggiungi', id, nome: `P${id}` }), statoVuoto());
  s = applica(s, { tipo: 'cena.crea' });
  assert.equal(applica(s, { tipo: 'cena.crea' }), s);
  const mette = (persona, squadra) => { s = applica(s, { tipo: 'cena.assegna', persona, squadra }); };
  mette('a', 'antipasti'); mette('b', 'antipasti'); mette('c', 'primo'); mette('d', 'secondo');
  assert.throws(() => applica(s, { tipo: 'cena.avvia' }), /Dolce/);
  assert.throws(() => votaCena(s, 'a', {}), /chiusa/);
  mette('e', 'dolce'); // f non ha cucinato
  s = applica(s, { tipo: 'cena.avvia' });
  assert.throws(() => applica(s, { tipo: 'cena.assegna', persona: 'a', squadra: 'dolce' }));
  assert.throws(() => applica(s, { tipo: 'cena.chiudi' }), /Nessuno/);

  assert.deepEqual(schedaCena(s, 'a').piatti.map((q) => q.id), ['primo', 'secondo', 'dolce']);
  assert.equal(schedaCena(s, 'f').piatti.length, 4);
  for (const v of [{}, { primo: 6, secondo: 1, dolce: 1 }, { primo: 1.5, secondo: 1, dolce: 1 }, { primo: '3', secondo: 1, dolce: 1 }]) assert.throws(() => votaCena(s, 'a', v));

  const v = (id, antipasti, primo, secondo, dolce) => { s = votaCena(s, id, { antipasti, primo, secondo, dolce }); };
  // Antipasti: 4 votanti a 4 (somma 16, media 4). Primo: 5 a 3,6 (somma 18): vince la media.
  v('a', 5, 4, 0, 1); v('b', 5, 4, 0, 1); v('c', 4, 5, 0, 1); v('d', 4, 4, 5, 1); v('e', 4, 3, 0, 5); v('f', 4, 3, 0, 1);
  assert.equal(s.voti.a.antipasti, undefined); // il voto a sé stessi non viene salvato
  assert.ok(chi.every((id) => haVotato(s, id)));
  assert.deepEqual(pubblico(s).cena.votanti, chi);
  assert.equal('voti' in pubblico(s), false);

  const chiusa = applica(s, { tipo: 'cena.chiudi' }, 1);
  assert.deepEqual(chiusa.cena.risultati.map((r) => [r.id, r.media, r.voti, r.posto, r.punti]), [['antipasti', 4, 4, 1, 5], ['primo', 3.6, 5, 2, 3], ['dolce', 1, 5, 3, 2], ['secondo', 0, 5, 4, 1]]);
  const tot = Object.fromEntries(classifica(chiusa).map((r) => [r.id, r.totale]));
  assert.deepEqual(tot, { a: 5, b: 5, c: 3, e: 2, d: 1, f: 0 });
  assert.equal(applica(chiusa, { tipo: 'cena.chiudi' }), chiusa); // due tocchi non valgono doppio
  assert.throws(() => votaCena(chiusa, 'a', { primo: 0, secondo: 0, dolce: 0 }), /chiusa/);

  const riaperta = applica(chiusa, { tipo: 'cena.riapri' });
  assert.equal(riaperta.movimenti.length, 0);
  assert.equal(applica(riaperta, { tipo: 'cena.chiudi' }, 1).movimenti.length, 5);

  // Chi cambia squadra a votazione fermata: il voto al proprio piatto non conta più.
  let f = applica(applica(s, { tipo: 'cena.ferma' }), { tipo: 'cena.assegna', persona: 'f', squadra: 'secondo' });
  f = applica(applica(f, { tipo: 'cena.avvia' }), { tipo: 'cena.chiudi' }, 1);
  assert.equal(f.cena.risultati.find((r) => r.id === 'secondo').voti, 4);

  const senzaA = applica(s, { tipo: 'persona.togli', id: 'a' });
  assert.equal(senzaA.voti.a ?? senzaA.cena.membri.a, undefined);
  const tolta = applica(chiusa, { tipo: 'gioco.togli', id: 'cena' });
  assert.deepEqual([tolta.cena, tolta.voti, tolta.movimenti.length], [undefined, undefined, 0]);
  const zero = applica(chiusa, { tipo: 'punti.azzera' });
  assert.deepEqual([zero.cena.fase, zero.cena.membri.a, zero.voti], ['squadre', 'antipasti', {}]);
});

test('gara di cucina: pari merito', async () => {
  const { votaCena } = await import('../public/torneo.js');
  const squadre = { a: 'antipasti', b: 'primo', c: 'secondo', d: 'dolce' };
  let s = applica(statoVuoto(), { tipo: 'cena.crea' });
  for (const [id, squadra] of Object.entries(squadre)) s = applica(applica(s, { tipo: 'persona.aggiungi', id, nome: id }), { tipo: 'cena.assegna', persona: id, squadra });
  s = applica(s, { tipo: 'cena.avvia' });
  for (const id of 'abcd') s = votaCena(s, id, { antipasti: 4, primo: 4, secondo: 2, dolce: 1 });
  assert.deepEqual(applica(s, { tipo: 'cena.chiudi' }).cena.risultati.map((r) => r.punti), [5, 5, 2, 1]);
});

test('fine del torneo: proroga, chiusura a mano, riapertura', () => {
  const fine = (s, f) => applica(s, { tipo: 'torneo.fine', fine: f });
  let s = applica(applica(statoVuoto(), { tipo: 'persona.aggiungi', id: 'a', nome: 'A' }), { tipo: 'gioco.aggiungi', id: 'g', nome: 'G', valori: [1] });
  assert.throws(() => fine(s, 'boh'));
  assert.throws(() => fine(s, 'finito'), /punti/);
  s = applica(fine(s, 'mano'), { tipo: 'punti.assegna', id: 'm', persona: 'a', gioco: 'g', punti: 1 });
  assert.equal(s.fine, 'mano');
  s = fine(s, 'finito');
  assert.equal(s.movimenti.length, 1);
  assert.equal(applica(s, { tipo: 'punti.azzera' }).fine, 'mano');
  assert.equal(fine(s, 'mezzanotte').fine, 'mezzanotte');
});

test('gioco senza punteggi fissi', () => {
  let s = applica(applica(statoVuoto(), { tipo: 'persona.aggiungi', id: 'a', nome: 'A' }), { tipo: 'gioco.aggiungi', id: 'n', nome: 'Nerf', valori: [] });
  s = applica(s, { tipo: 'punti.assegna', id: 'm', persona: 'a', gioco: 'n', punti: 7 });
  assert.equal(classifica(s)[0].totale, 7);
  s = applica(s, { tipo: 'cena.crea' });
  assert.throws(() => applica(s, { tipo: 'gioco.modifica', id: 'cena', nome: 'Cena', valori: [] }));
});
