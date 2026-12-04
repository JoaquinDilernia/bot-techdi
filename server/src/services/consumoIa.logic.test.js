import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rangosDias, inicioMesAR, resumirConsumo } from './consumoIa.logic.js';

const NOW = new Date('2026-12-04T16:00:00Z'); // 4/12 13:00 ART

test('rangosDias: días ART terminando hoy, ascendentes', () => {
  const r = rangosDias(NOW, 2);
  assert.deepEqual(r.map(d => d.dia), ['2026-12-03', '2026-12-04']);
  assert.equal(r[1].desde.toISOString(), '2026-12-04T03:00:00.000Z');
  assert.equal(r[1].hasta.toISOString(), '2026-12-05T03:00:00.000Z');
});

test('rangosDias: a las 23:30 ART el día sigue siendo el de Argentina', () => {
  const r = rangosDias(new Date('2026-12-05T02:30:00Z'), 1);
  assert.equal(r[0].dia, '2026-12-04');
});

test('inicioMesAR', () => {
  assert.equal(inicioMesAR(NOW).toISOString(), '2026-12-01T03:00:00.000Z');
});

const historia = (valorPrevio, hoy, n = 30) =>
  rangosDias(NOW, n).map((d, i, arr) => ({ dia: d.dia, usd: i === arr.length - 1 ? hoy : valorPrevio }));

test('disparado: hoy > 2× promedio y > 0,50', () => {
  const r = resumirConsumo({ now: NOW, mes: 12.4, dias: historia(0.4, 0.85) });
  assert.ok(Math.abs(r.promedio14 - 0.4) < 1e-9);
  assert.equal(r.hoy, 0.85);
  assert.equal(r.disparado, true);
});

test('no disparado si no llega a 2×', () => {
  assert.equal(resumirConsumo({ now: NOW, mes: 5, dias: historia(0.4, 0.7) }).disparado, false);
});

test('no disparado por debajo de US$0,50 aunque sea 3×', () => {
  assert.equal(resumirConsumo({ now: NOW, mes: 1, dias: historia(0.1, 0.3) }).disparado, false);
});

test('sin historia (promedio 0) y hoy > 0,50 → disparado', () => {
  assert.equal(resumirConsumo({ now: NOW, mes: 0.6, dias: historia(0, 0.6) }).disparado, true);
});

test('proyección: mes / días transcurridos × días del mes', () => {
  const r = resumirConsumo({ now: NOW, mes: 12.4, dias: historia(0.4, 0.85) });
  assert.ok(Math.abs(r.proyeccion - 12.4 / (3 + 13 / 24) * 31) < 1e-6);
});

test('proyección finita en el primer minuto del mes', () => {
  const r = resumirConsumo({ now: new Date('2026-12-01T03:10:00Z'), mes: 0.05, dias: historia(0, 0.05) });
  assert.ok(Number.isFinite(r.proyeccion));
  assert.ok(Math.abs(r.proyeccion - 0.05 * 24 * 31) < 1e-6);
});

test('dias devuelve los últimos 30 con hoy al final', () => {
  const r = resumirConsumo({ now: NOW, mes: 1, dias: historia(0.1, 0.2, 30) });
  assert.equal(r.dias.length, 30);
  assert.equal(r.dias.at(-1).dia, '2026-12-04');
});
