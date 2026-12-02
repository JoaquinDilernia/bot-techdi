import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isWithinBusinessHoursAt, textoHorario } from './businessHours.js';

test('martes 10:00 AR está dentro', () => assert.equal(isWithinBusinessHoursAt(new Date('2026-10-20T13:00:00Z')), true));
test('martes 18:00 AR está fuera (fin exclusivo)', () => assert.equal(isWithinBusinessHoursAt(new Date('2026-10-20T21:00:00Z')), false));
test('martes 08:59 AR está fuera', () => assert.equal(isWithinBusinessHoursAt(new Date('2026-10-20T11:59:00Z')), false));
test('sábado 11:00 AR está fuera con config por defecto', () => assert.equal(isWithinBusinessHoursAt(new Date('2026-10-24T14:00:00Z')), false));
test('sábado 11:00 AR está dentro si businessDays incluye 6', () => assert.equal(isWithinBusinessHoursAt(new Date('2026-10-24T14:00:00Z'), { businessDays: [1, 2, 3, 4, 5, 6] }), true));

const conSabado = { businessHours: { enabled: true, schedule: {
  monday: { active: true, open: '09:00', close: '18:00' }, tuesday: { active: true, open: '09:00', close: '18:00' },
  wednesday: { active: true, open: '09:00', close: '18:00' }, thursday: { active: true, open: '09:00', close: '18:00' },
  friday: { active: true, open: '09:00', close: '18:00' }, saturday: { active: true, open: '10:00', close: '14:00' },
  sunday: { active: false, open: null, close: null },
} } };

test('usa el horario de Config cuando está activado (sábado 11:00 dentro)', () => assert.equal(isWithinBusinessHoursAt(new Date('2026-10-24T14:00:00Z'), conSabado), true));
test('horario de Config: sábado 14:30 fuera', () => assert.equal(isWithinBusinessHoursAt(new Date('2026-10-24T17:30:00Z'), conSabado), false));
test('horario de Config apagado: vuelve al de siempre', () => assert.equal(isWithinBusinessHoursAt(new Date('2026-10-24T14:00:00Z'), { businessHours: { ...conSabado.businessHours, enabled: false } }), false));
test('texto del horario', () => {
  assert.equal(textoHorario(conSabado), 'lun a vie de 9 a 18 hs y sáb de 10 a 14 hs');
  assert.equal(textoHorario({}), 'lun a vie de 9 a 18 hs');
});
