// Acceso TechDI unificado (2026-12-02): una cuenta del equipo TechDI
// (admin@techdi.com.ar) entra a todos los paneles de clientes. La clave vive
// SOLO acá (Firestore techdi_staff, scrypt con sal). Cada panel, cuando
// alguien entra con un email @techdi.com.ar, pregunta a POST /api/staff/verify.
// La clave se carga con: node scripts/staff-clave.mjs admin@techdi.com.ar
import { scryptSync, randomBytes, timingSafeEqual } from 'crypto';
import { getDb } from './firebase.service.js';

export const STAFF_COLLECTION = 'techdi_staff';
const N = 16384; // costo scrypt

export const normEmail = (e) => String(e ?? '').toLowerCase().trim();

export function hashClave(clave, sal = randomBytes(16).toString('hex')) {
  const h = scryptSync(String(clave), sal, 64, { N }).toString('hex');
  return `scrypt$${sal}$${h}`;
}

export function claveOk(clave, guardado) {
  const [tipo, sal, h] = String(guardado ?? '').split('$');
  if (tipo !== 'scrypt' || !sal || !h) return false;
  const a = Buffer.from(h, 'hex');
  const b = scryptSync(String(clave ?? ''), sal, 64, { N });
  return a.length === b.length && timingSafeEqual(a, b);
}

// Bloqueo por email: 8 fallos en 15 min → 15 min bloqueado (todos los paneles
// pasan por acá, así que esto frena probar claves desde cualquiera de ellos).
const MAX_FALLOS = 8;
const VENTANA_MS = 15 * 60 * 1000;
const fallos = new Map(); // email → [timestamps]

export function bloqueado(email, now = Date.now()) {
  const l = (fallos.get(email) ?? []).filter((t) => now - t < VENTANA_MS);
  fallos.set(email, l);
  return l.length >= MAX_FALLOS;
}
export function registrarFallo(email, now = Date.now()) {
  fallos.set(email, [...(fallos.get(email) ?? []), now]);
}
export function limpiarFallos(email) { fallos.delete(email); }

/** { email, name } si la clave es correcta y la cuenta está activa; si no, null. */
export async function verificarStaff(email, clave, { db = getDb(), now = Date.now() } = {}) {
  const id = normEmail(email);
  if (!id || !clave) return { ok: false };
  if (bloqueado(id, now)) return { ok: false, bloqueado: true };
  const doc = await db.collection(STAFF_COLLECTION).doc(id).get();
  const d = doc.exists ? doc.data() : null;
  if (!d || d.activo === false || !claveOk(clave, d.claveHash)) {
    registrarFallo(id, now);
    return { ok: false };
  }
  limpiarFallos(id);
  return { ok: true, email: id, name: d.name || 'TechDI' };
}
