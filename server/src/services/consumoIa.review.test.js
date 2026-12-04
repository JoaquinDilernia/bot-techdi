import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cambiosProyecto } from './org.logic.js';
import { listarBots } from './consumoIa.service.js';

test('cambiosProyecto: botId ausente → "" no cuenta como cambio', () => {
  assert.deepEqual(cambiosProyecto({ descripcion: 'a' }, { descripcion: 'b', botId: '' }).map(c => c.campo), ['descripción']);
});

test('cambiosProyecto: botId nuevo sí cuenta', () => {
  assert.deepEqual(cambiosProyecto({}, { botId: 'selvaggio' }), [{ campo: 'bot', antes: null, despues: 'selvaggio' }]);
});

test('listarBots: si listCollections falla devuelve [] (no rompe el endpoint)', async () => {
  const db = { listCollections: async () => { throw new Error('timeout'); } };
  assert.deepEqual(await listarBots(db, new Date('2030-01-01T00:00:00Z')), []);
});

test('listarBots: se cachea 10 min', async () => {
  let n = 0;
  const db = { listCollections: async () => { n++; return [{ id: 'bot-x_usage_logs' }, { id: 'otra' }]; } };
  const t0 = new Date('2031-01-01T00:00:00Z');
  assert.deepEqual(await listarBots(db, t0), ['x']);
  await listarBots(db, new Date(t0.getTime() + 5 * 60000));
  assert.equal(n, 1);
});
