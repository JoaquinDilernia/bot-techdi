import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizarTarea, diffTarea, marcasDeEstado, repaso, normalizarLinks } from './org.logic.js';

test('normalizarTarea: completa valores por defecto y valida', () => {
  const t = normalizarTarea({ titulo: '  Subir dist de PMC ', vence: '2026-12-07', responsableId: 'a1' });
  assert.equal(t.titulo, 'Subir dist de PMC');
  assert.equal(t.estado, 'pendiente');
  assert.equal(t.prioridad, 'normal');
  assert.equal(t.responsableId, 'a1');
  assert.equal(t.proyectoId, null);
  assert.throws(() => normalizarTarea({ titulo: '' }), /título/);
  assert.throws(() => normalizarTarea({ titulo: 'x', estado: 'otro' }), /Estado/);
  assert.throws(() => normalizarTarea({ titulo: 'x', vence: '7/12' }), /Fecha/);
});

test('normalizarTarea parcial: solo toca lo que viene', () => {
  assert.deepEqual(normalizarTarea({ estado: 'hecha' }, { parcial: true }), { estado: 'hecha' });
  assert.deepEqual(normalizarTarea({ responsableId: '' }, { parcial: true }), { responsableId: null });
});

test('diffTarea: registra solo los campos que cambiaron', () => {
  const antes = { titulo: 'A', estado: 'pendiente', responsableId: null };
  assert.deepEqual(diffTarea(antes, { titulo: 'A', estado: 'en_curso', responsableId: 'x' }), [
    { campo: 'estado', antes: 'pendiente', despues: 'en_curso' },
    { campo: 'responsableId', antes: null, despues: 'x' },
  ]);
  assert.deepEqual(diffTarea(antes, { orden: 3 }), []);
});

test('marcasDeEstado: hechaAt al terminar, se borra si se reabre', () => {
  const ahora = new Date('2026-12-02T12:00:00Z');
  assert.deepEqual(marcasDeEstado({ estado: 'en_curso' }, { estado: 'hecha' }, ahora), { hechaAt: ahora });
  assert.deepEqual(marcasDeEstado({ estado: 'hecha' }, { estado: 'pendiente' }, ahora), { hechaAt: null });
  assert.deepEqual(marcasDeEstado({ estado: 'hecha' }, { titulo: 'x' }, ahora), {});
});

test('repaso: hechas y nuevas desde la reunión anterior, vencidas y abiertas por persona', () => {
  const desde = new Date('2026-11-29T00:00:00Z').getTime();
  const tareas = [
    { id: '1', estado: 'hecha', hechaAt: new Date('2026-11-30'), createdAt: new Date('2026-11-20') },
    { id: '2', estado: 'hecha', hechaAt: new Date('2026-11-20'), createdAt: new Date('2026-11-10') },
    { id: '3', estado: 'pendiente', responsableId: 'sofi', prioridad: 'normal', vence: '2026-12-01', createdAt: new Date('2026-12-01') },
    { id: '4', estado: 'revision', responsableId: 'sofi', prioridad: 'urgente', createdAt: new Date('2026-11-01') },
    { id: '5', estado: 'en_curso', prioridad: 'normal', createdAt: new Date('2026-11-01') },
    { id: '6', estado: 'pendiente', archivada: true, createdAt: new Date('2026-12-01') },
  ];
  const r = repaso(tareas, { desde, hoy: '2026-12-02' });
  assert.deepEqual(r.hechas.map((t) => t.id), ['1']);
  assert.deepEqual(r.nuevas.map((t) => t.id), ['3']);
  assert.deepEqual(r.vencidas.map((t) => t.id), ['3']);
  assert.deepEqual(r.enRevision.map((t) => t.id), ['4']);
  assert.deepEqual(r.porResponsable.sofi.map((t) => t.id), ['4', '3']); // urgente primero
  assert.deepEqual(r.porResponsable.sin.map((t) => t.id), ['5']);
  assert.equal(r.totalAbiertas, 3);
});

test('normalizarLinks: solo http(s) y con nombre', () => {
  assert.deepEqual(normalizarLinks([
    { label: 'Panel', url: 'https://panel.x.com' },
    { label: '', url: 'https://web.x.com/inicio' },
    { label: 'malo', url: 'javascript:alert(1)' },
  ]), [
    { label: 'Panel', url: 'https://panel.x.com' },
    { label: 'web.x.com', url: 'https://web.x.com/inicio' },
  ]);
});
