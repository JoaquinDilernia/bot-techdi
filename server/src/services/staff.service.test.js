import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hashClave, claveOk, verificarStaff } from './staff.service.js';

const fakeDb = (docs) => ({
  collection: () => ({ doc: (id) => ({ get: async () => ({ exists: id in docs, data: () => docs[id] }) }) }),
});

test('hash con sal: verifica la clave correcta y rechaza otra', () => {
  const h = hashClave('una clave larga');
  assert.notEqual(h, hashClave('una clave larga')); // otra sal
  assert.equal(claveOk('una clave larga', h), true);
  assert.equal(claveOk('otra', h), false);
  assert.equal(claveOk('x', 'sha256hexviejo'), false);
});

test('verifica cuenta activa, rechaza desactivada o inexistente', async () => {
  const db = fakeDb({
    'admin@techdi.com.ar': { name: 'TechDI', claveHash: hashClave('clave-buena-1'), activo: true },
    'baja@techdi.com.ar': { claveHash: hashClave('clave-buena-1'), activo: false },
  });
  assert.deepEqual(await verificarStaff(' Admin@TechDI.com.ar ', 'clave-buena-1', { db }), { ok: true, email: 'admin@techdi.com.ar', name: 'TechDI' });
  assert.equal((await verificarStaff('baja@techdi.com.ar', 'clave-buena-1', { db })).ok, false);
  assert.equal((await verificarStaff('nadie@techdi.com.ar', 'x', { db })).ok, false);
});

test('bloquea el email después de 8 fallos en 15 minutos', async () => {
  const db = fakeDb({ 'b@techdi.com.ar': { claveHash: hashClave('clave-buena-1') } });
  const now = 1_000_000;
  for (let i = 0; i < 8; i++) await verificarStaff('b@techdi.com.ar', 'mal', { db, now });
  assert.equal((await verificarStaff('b@techdi.com.ar', 'clave-buena-1', { db, now })).bloqueado, true);
  assert.equal((await verificarStaff('b@techdi.com.ar', 'clave-buena-1', { db, now: now + 16 * 60 * 1000 })).ok, true);
});
