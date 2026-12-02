import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leerComandoDev, buscarRepo, elegirPedido, tituloIssue, textoEstado } from './devRequests.logic.js';

test('leerComandoDev', () => {
  assert.deepEqual(leerComandoDev('dev pmc: agregá un filtro por fecha'), { tipo: 'pedido', proyecto: 'pmc', texto: 'agregá un filtro por fecha' });
  assert.deepEqual(leerComandoDev('Dev Alto Rancho: cambiá el texto del saludo'), { tipo: 'pedido', proyecto: 'Alto Rancho', texto: 'cambiá el texto del saludo' });
  assert.deepEqual(leerComandoDev('dev #3: que el botón sea verde'), { tipo: 'corregir', n: 3, texto: 'que el botón sea verde' });
  assert.deepEqual(leerComandoDev('dev estado'), { tipo: 'estado' });
  assert.deepEqual(leerComandoDev('dev'), { tipo: 'estado' });
  assert.deepEqual(leerComandoDev('aprobá #12'), { tipo: 'aprobar', n: 12 });
  assert.deepEqual(leerComandoDev('Aprobalo'), { tipo: 'aprobar', n: null });
  assert.deepEqual(leerComandoDev('descartá 4'), { tipo: 'descartar', n: 4 });
  assert.deepEqual(leerComandoDev('dev cualquier cosa sin dos puntos'), { tipo: 'ayuda' });
  assert.equal(leerComandoDev('hola'), null);
  assert.equal(leerComandoDev('development'), null);
});

test('buscarRepo por alias', () => {
  assert.equal(buscarRepo('PMC').repo, 'JoaquinDilernia/PMC-SALUD');
  assert.equal(buscarRepo('Línea 126').id, 'linea126');
  assert.equal(buscarRepo('turnos yoga').id, 'turnos-yoga');
  assert.equal(buscarRepo('yoga').id, 'yoga');
  assert.equal(buscarRepo('gineza'), null);
});

test('elegirPedido y textos', () => {
  const ps = [{ n: 1, estado: 'listo' }, { n: 2, estado: 'trabajando' }];
  assert.equal(elegirPedido(null, ps).n, 1);
  assert.equal(elegirPedido(2, ps).n, 2);
  assert.equal(elegirPedido(null, [...ps, { n: 3, estado: 'listo' }]), null);
  assert.equal(tituloIssue('x'.repeat(100)).length, 78);
  assert.match(textoEstado([{ n: 1, estado: 'listo', repoNombre: 'PMC Salud', titulo: 'Filtro', prUrl: 'https://g/pr/1' }]), /#1 PMC Salud — Filtro\n.*listo para aprobar · https:\/\/g\/pr\/1/);
  assert.match(textoEstado([]), /No hay pedidos/);
});
