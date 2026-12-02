import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leerComando, buscarPersona, buscarProyecto, armarTarea, textoConfirmacion, textoPendientes } from './equipoWhatsapp.logic.js';

const equipo = [
  { id: 'joa', name: 'Joaquín Di Lernia' },
  { id: 'sofi', name: 'Sofia Di lernia' },
  { id: 'agus', name: 'Agustín Baña' },
];
const proyectos = [{ id: 'p1', nombre: 'Selvaggio' }, { id: 'p2', nombre: 'PMC Salud' }, { id: 'p3', nombre: 'TechDI (interno)' }];

test('leerComando: tarea, pendientes y mensajes comunes', () => {
  assert.deepEqual(leerComando('Tarea: subir fotos nuevas a Selvaggio'), { tipo: 'tarea', texto: 'subir fotos nuevas a Selvaggio' });
  assert.deepEqual(leerComando('anotá cambiar el logo de PMC'), { tipo: 'tarea', texto: 'cambiar el logo de PMC' });
  assert.deepEqual(leerComando('mis pendientes?'), { tipo: 'lista' });
  assert.deepEqual(leerComando('Pendientes'), { tipo: 'lista' });
  assert.equal(leerComando('hola, cómo andan?'), null);
  assert.equal(leerComando('la tarea de ayer quedó?'), null);
});

test('buscar persona y proyecto por nombre aproximado', () => {
  assert.equal(buscarPersona('Sofi', equipo).id, 'sofi');
  assert.equal(buscarPersona('agustin', equipo).id, 'agus');
  assert.equal(buscarPersona('Pedro', equipo), null);
  assert.equal(buscarProyecto('pmc', proyectos).id, 'p2');
  assert.equal(buscarProyecto('techdi', proyectos).id, 'p3');
  assert.equal(buscarProyecto('Gineza', proyectos), null);
});

test('armarTarea: valida lo que extrajo Claude', () => {
  const t = armarTarea(
    { titulo: 'Subir fotos nuevas', proyecto: 'Selvaggio', responsable: 'Joaquín', prioridad: 'urgente', vence: '2026-12-05' },
    { proyectos, equipo, autor: equipo[1], textoOriginal: 'subir fotos nuevas a selvaggio urgente para el viernes, joaco' },
  );
  assert.deepEqual({ ...t, detalle: undefined }, { titulo: 'Subir fotos nuevas', detalle: undefined, prioridad: 'urgente', vence: '2026-12-05', responsableId: 'joa', proyectoId: 'p1', pedidoPorId: 'sofi' });
  const raro = armarTarea({ prioridad: 'altísima', vence: 'viernes' }, { textoOriginal: 'algo' });
  assert.equal(raro.titulo, 'algo');
  assert.equal(raro.prioridad, 'normal');
  assert.equal(raro.vence, null);
});

test('textos de confirmación y de pendientes', () => {
  assert.equal(
    textoConfirmacion({ titulo: 'Subir fotos', proyectoId: 'p1', responsableId: 'joa', prioridad: 'urgente', vence: '2026-12-05' }, { proyectos, equipo }),
    '✅ Anotado en el tablero: *Subir fotos*\nSelvaggio · para Joaquín · urgente · vence sáb 5/12',
  );
  const txt = textoPendientes(equipo[0], [
    { titulo: 'A', responsableId: 'joa', estado: 'pendiente', prioridad: 'normal' },
    { titulo: 'B', responsableId: 'joa', estado: 'pendiente', prioridad: 'urgente', vence: '2026-12-01', proyectoId: 'p2' },
    { titulo: 'C', responsableId: 'joa', estado: 'hecha' },
    { titulo: 'D', responsableId: 'sofi', estado: 'pendiente' },
  ], { proyectos, hoy: '2026-12-02' });
  assert.equal(txt, 'Tus pendientes (2):\n🔴 B (PMC Salud) — mar 1/12\n• A');
  assert.match(textoPendientes(equipo[2], []), /no tenés pendientes/);
});
