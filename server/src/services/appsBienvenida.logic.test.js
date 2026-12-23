import test from 'node:test';
import assert from 'node:assert/strict';
import { revisarPedido, textoDe } from './appsBienvenida.logic.js';
import { toWaContactId } from './phone.js';

const bien = { app: 'envios', tienda: '123', nombre: ' Ana  Paz ', telefono: '11 2233-4455' };

test('arma el envío con el primer nombre y el teléfono de WhatsApp', () => {
  const p = revisarPedido(bien, toWaContactId);
  assert.deepEqual(p, { id: 'envios_123', contactId: '5491122334455', nombre: 'Ana Paz', params: ['Ana', 'Envíos Ordenados'] });
  assert.match(textoDe(p.params), /^Hola Ana, soy .* Ya tenés Envíos Ordenados instalada/);
  assert.doesNotMatch(textoDe(p.params), /\{\{/);
});

test('conoce las seis apps', () => {
  for (const [app, nombre] of [['avisos', 'Avisos Checkout'], ['envios', 'Envíos Ordenados'], ['regalo', 'Elegí tu Regalo'], ['comprar', 'Comprar con IA'], ['precios', 'Precios Programados'], ['suma', 'Sumá al Pedido']]) {
    assert.equal(revisarPedido({ ...bien, app }, toWaContactId).params[1], nombre);
  }
});

test('rechaza lo que no sirve', () => {
  for (const x of [null, {}, { ...bien, app: 'otra' }, { ...bien, app: 'toString' }, { ...bien, tienda: '../x' }, { ...bien, telefono: '123' }, { ...bien, telefono: '' }, { ...bien, nombre: ' ' }]) {
    assert.equal(revisarPedido(x, toWaContactId), null);
  }
});
