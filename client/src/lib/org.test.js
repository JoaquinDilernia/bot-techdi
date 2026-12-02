import { describe, it, expect } from 'vitest';
import { iniciales, fechaCorta, vencimiento, filtrarTareas, columnas, describirCambio, resumenProyecto, aMs } from './org.js';

describe('espacio TechDI', () => {
  it('iniciales y fecha corta', () => {
    expect(iniciales('Sofia Di lernia')).toBe('SD');
    expect(iniciales('')).toBe('?');
    expect(fechaCorta('2026-12-06')).toBe('dom 6 dic');
  });

  it('vencimiento respecto de hoy', () => {
    const hoy = '2026-12-02';
    expect(vencimiento({ vence: '2026-12-01', estado: 'pendiente' }, hoy)).toBe('vencida');
    expect(vencimiento({ vence: '2026-12-02', estado: 'en_curso' }, hoy)).toBe('hoy');
    expect(vencimiento({ vence: '2026-12-04', estado: 'pendiente' }, hoy)).toBe('pronto');
    expect(vencimiento({ vence: '2026-12-20', estado: 'pendiente' }, hoy)).toBe('');
    expect(vencimiento({ vence: '2026-12-01', estado: 'hecha' }, hoy)).toBe('');
  });

  it('filtros por persona, proyecto y texto', () => {
    const ts = [
      { id: 1, titulo: 'Dist PMC', responsableId: 'a', proyectoId: 'p' },
      { id: 2, titulo: 'Logo', responsableId: null, proyectoId: null },
    ];
    expect(filtrarTareas(ts, { persona: 'a' }).map((t) => t.id)).toEqual([1]);
    expect(filtrarTareas(ts, { persona: 'sin' }).map((t) => t.id)).toEqual([2]);
    expect(filtrarTareas(ts, { proyecto: 'sin' }).map((t) => t.id)).toEqual([2]);
    expect(filtrarTareas(ts, { texto: 'pmc' }).map((t) => t.id)).toEqual([1]);
  });

  it('columnas: urgentes primero; hechas, la última terminada arriba', () => {
    const c = columnas([
      { id: 1, estado: 'pendiente', prioridad: 'normal', orden: 1 },
      { id: 2, estado: 'pendiente', prioridad: 'urgente', orden: 5 },
      { id: 3, estado: 'hecha', hechaAt: { _seconds: 10 } },
      { id: 4, estado: 'hecha', hechaAt: { _seconds: 20 } },
    ]);
    expect(c.pendiente.map((t) => t.id)).toEqual([2, 1]);
    expect(c.hecha.map((t) => t.id)).toEqual([4, 3]);
    expect(c.en_curso).toEqual([]);
  });

  it('historial legible', () => {
    const equipo = [{ id: 's', name: 'Sofía' }];
    expect(describirCambio({ campo: 'estado', antes: 'pendiente', despues: 'en_curso' })).toBe('estado: Pendiente → En curso');
    expect(describirCambio({ campo: 'responsableId', antes: null, despues: 's' }, { equipo })).toBe('responsable: nadie → Sofía');
  });

  it('resumen de un proyecto', () => {
    const r = resumenProyecto('p', [
      { proyectoId: 'p', estado: 'pendiente', prioridad: 'urgente', vence: '2026-11-30' },
      { proyectoId: 'p', estado: 'hecha' },
      { proyectoId: 'x', estado: 'pendiente' },
    ], [{ proyectoId: 'p', estado: 'abierto' }, { proyectoId: 'p', estado: 'resuelto' }], '2026-12-02');
    expect(r).toEqual({ abiertas: 1, urgentes: 1, vencidas: 1, tickets: 1 });
    expect(aMs({ _seconds: 2 })).toBe(2000);
  });
});
