import { getDb } from './firebase.service.js';
import { normalizarLinks } from './org.logic.js';
import { registrar } from './org.service.js';

const quienDe = (agent) => ({ id: agent?.id ?? null, name: agent?.name ?? agent?.email ?? '—' });
const COLOR = /^#[0-9a-f]{6}$/i;
// botId = el <id> de la colección bot-<id>_usage_logs (consumo de IA).
const BOT_ID = /^[a-z0-9-]+$/;
const normalizarBotId = (v) => (typeof v === 'string' && BOT_ID.test(v) ? v : '');

const COLLECTION = 'bot-techdi_projects';

// contactPhones es un array plano de strings, separado de `contactos` (array
// de objetos), porque Firestore no permite hacer `array-contains` sobre un
// campo DENTRO de objetos anidados en un array — solo sobre valores
// primitivos. Se recalcula server-side en cada write, nunca se confía en que
// el cliente lo mande sincronizado con `contactos`.
function normalizePhone(phone) {
  return (phone || '').replace(/\D/g, '');
}

function buildContactPhones(contactos = []) {
  return [...new Set(contactos.map(c => normalizePhone(c.telefono)).filter(Boolean))];
}

export async function getAllProjects() {
  const db = getDb();
  const snap = await db.collection(COLLECTION).orderBy('nombre').get();
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function getProjectById(id) {
  const db = getDb();
  const doc = await db.collection(COLLECTION).doc(id).get();
  if (!doc.exists) return null;
  return { id: doc.id, ...doc.data() };
}

export async function createProject({ nombre, empresa, descripcion = '', estado = 'activo', contactos = [], links = [], color = '', botId = '' }, agent) {
  const db = getDb();
  const project = {
    nombre,
    empresa,
    descripcion,
    estado,
    contactos,
    contactPhones: buildContactPhones(contactos),
    links: normalizarLinks(links),
    color: COLOR.test(color) ? color : '',
    botId: normalizarBotId(botId),
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const ref = await db.collection(COLLECTION).add(project);
  await registrar(db, { tipo: 'proyecto', refId: ref.id, titulo: nombre, accion: 'creó', proyectoId: ref.id, quien: quienDe(agent) });
  return { id: ref.id, ...project };
}

export async function updateProject(id, { nombre, empresa, descripcion, estado, contactos, links, color, botId } = {}, agent) {
  const db = getDb();
  const prev = (await db.collection(COLLECTION).doc(id).get()).data() ?? {};
  const update = { updatedAt: new Date() };
  if (nombre !== undefined) update.nombre = nombre;
  if (empresa !== undefined) update.empresa = empresa;
  if (descripcion !== undefined) update.descripcion = descripcion;
  if (estado !== undefined) update.estado = estado;
  if (contactos !== undefined) {
    update.contactos = contactos;
    update.contactPhones = buildContactPhones(contactos);
  }
  if (links !== undefined) update.links = normalizarLinks(links);
  if (color !== undefined) update.color = COLOR.test(color) ? color : '';
  if (botId !== undefined) update.botId = normalizarBotId(botId);
  await db.collection(COLLECTION).doc(id).update(update);
  const NOMBRES = { nombre: 'nombre', empresa: 'empresa', descripcion: 'descripción', estado: 'estado', contactos: 'contactos', links: 'links', color: 'color', botId: 'bot' };
  const cambios = Object.keys(NOMBRES).filter((k) => k in update && JSON.stringify(update[k] ?? null) !== JSON.stringify(prev[k] ?? null))
    .map((k) => ({ campo: NOMBRES[k], antes: typeof prev[k] === 'object' ? null : prev[k] ?? null, despues: typeof update[k] === 'object' ? null : update[k] }));
  if (cambios.length) await registrar(db, { tipo: 'proyecto', refId: id, titulo: update.nombre ?? prev.nombre, accion: 'cambió', cambios, proyectoId: id, quien: quienDe(agent) });
  const doc = await db.collection(COLLECTION).doc(id).get();
  return { id: doc.id, ...doc.data() };
}

export async function deleteProject(id) {
  await getDb().collection(COLLECTION).doc(id).delete();
}

// Usado por bot.service.js para vincular un ticket al proyecto correcto según
// el número de WhatsApp que escribe. Sin `.orderBy()` a propósito — una
// equality-only query con `array-contains` no necesita un índice compuesto
// (mismo criterio ya aplicado en otros bots de este workspace para no
// depender de índices que no existen todavía en un proyecto Firestore
// recién creado/migrado).
export async function findProjectByPhone(phone) {
  const db = getDb();
  const normalized = normalizePhone(phone);
  if (!normalized) return null;
  const snap = await db.collection(COLLECTION).where('contactPhones', 'array-contains', normalized).limit(1).get();
  if (snap.empty) return null;
  return { id: snap.docs[0].id, ...snap.docs[0].data() };
}
