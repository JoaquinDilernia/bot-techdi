import { getDb } from './firebase.service.js';
import { normalizarTarea, diffTarea, marcasDeEstado, repaso } from './org.logic.js';

// Organización interna de TechDI (tareas, reuniones e historial).
// Nada se borra: las tareas se archivan, y cada cambio queda en ACTIVIDAD.
const TAREAS = 'bot-techdi_tareas';
const REUNIONES = 'bot-techdi_reuniones';
const ACTIVIDAD = 'bot-techdi_actividad';

const conId = (d) => ({ id: d.id, ...d.data() });
const quienDe = (agent) => ({ id: agent?.id ?? null, name: agent?.name ?? agent?.email ?? '—' });

export async function registrar(db, { tipo, refId, titulo, accion, cambios = [], texto = '', proyectoId = null, quien }) {
  await db.collection(ACTIVIDAD).add({ tipo, refId, titulo, accion, cambios, texto, proyectoId, quien, at: new Date() });
}

// ── Tareas ──────────────────────────────────────────────
export async function listarTareas({ archivadas = false } = {}) {
  const snap = await getDb().collection(TAREAS).get();
  return snap.docs.map(conId).filter((t) => Boolean(t.archivada) === archivadas);
}

export async function crearTarea(input, agent) {
  const db = getDb();
  const t = normalizarTarea(input);
  const ahora = new Date();
  const tarea = {
    ...t,
    pedidoPorId: t.pedidoPorId ?? agent?.id ?? null,
    archivada: false,
    orden: Number(input.orden) || ahora.getTime(),
    hechaAt: t.estado === 'hecha' ? ahora : null,
    creadoPor: quienDe(agent),
    createdAt: ahora,
    updatedAt: ahora,
  };
  const ref = await db.collection(TAREAS).add(tarea);
  await registrar(db, { tipo: 'tarea', refId: ref.id, titulo: tarea.titulo, accion: 'creó', proyectoId: tarea.proyectoId, quien: quienDe(agent) });
  return { id: ref.id, ...tarea };
}

export async function editarTarea(id, input, agent) {
  const db = getDb();
  const ref = db.collection(TAREAS).doc(id);
  const doc = await ref.get();
  if (!doc.exists) return null;
  const antes = doc.data();
  const cambios = normalizarTarea(input, { parcial: true });
  const diff = diffTarea(antes, cambios);
  const update = { ...cambios, ...marcasDeEstado(antes, cambios), updatedAt: new Date() };
  await ref.update(update);
  if (diff.length) {
    const archivo = diff.find((c) => c.campo === 'archivada');
    await registrar(db, {
      tipo: 'tarea', refId: id, titulo: update.titulo ?? antes.titulo,
      accion: archivo ? (archivo.despues ? 'archivó' : 'recuperó') : 'cambió',
      cambios: diff, proyectoId: update.proyectoId ?? antes.proyectoId ?? null, quien: quienDe(agent),
    });
  }
  return { id, ...antes, ...update };
}

export async function comentarTarea(id, texto, agent) {
  const db = getDb();
  const doc = await db.collection(TAREAS).doc(id).get();
  if (!doc.exists) return null;
  const limpio = String(texto ?? '').trim().slice(0, 3000);
  if (!limpio) throw new Error('El comentario está vacío');
  await registrar(db, { tipo: 'tarea', refId: id, titulo: doc.data().titulo, accion: 'comentó', texto: limpio, proyectoId: doc.data().proyectoId ?? null, quien: quienDe(agent) });
  await doc.ref.update({ updatedAt: new Date() });
  return true;
}

// ── Historial ───────────────────────────────────────────
// Por tarea / reunión: un solo where (sin índice compuesto) y orden en memoria.
export async function actividadDe(refId) {
  const snap = await getDb().collection(ACTIVIDAD).where('refId', '==', refId).get();
  return snap.docs.map(conId).sort((a, b) => b.at.toMillis() - a.at.toMillis());
}

export async function actividadDeProyecto(proyectoId) {
  const snap = await getDb().collection(ACTIVIDAD).where('proyectoId', '==', proyectoId).get();
  return snap.docs.map(conId).sort((a, b) => b.at.toMillis() - a.at.toMillis()).slice(0, 100);
}

export async function actividadReciente(limite = 150) {
  const snap = await getDb().collection(ACTIVIDAD).orderBy('at', 'desc').limit(limite).get();
  return snap.docs.map(conId);
}

// ── Reuniones ───────────────────────────────────────────
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export async function listarReuniones() {
  const snap = await getDb().collection(REUNIONES).get();
  return snap.docs.map(conId).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.createdAt.toMillis() - a.createdAt.toMillis());
}

export async function crearReunion({ fecha, titulo }, agent) {
  const db = getDb();
  if (!FECHA.test(String(fecha ?? ''))) throw new Error('Fecha inválida (AAAA-MM-DD)');
  const ahora = new Date();
  const r = { fecha, titulo: String(titulo ?? '').trim().slice(0, 120) || 'Reunión de equipo', notas: '', estado: 'abierta', creadoPor: quienDe(agent), createdAt: ahora, updatedAt: ahora };
  const ref = await db.collection(REUNIONES).add(r);
  await registrar(db, { tipo: 'reunion', refId: ref.id, titulo: `${r.titulo} · ${fecha}`, accion: 'creó', quien: quienDe(agent) });
  return { id: ref.id, ...r };
}

export async function editarReunion(id, { notas, titulo, estado }, agent) {
  const db = getDb();
  const ref = db.collection(REUNIONES).doc(id);
  const doc = await ref.get();
  if (!doc.exists) return null;
  const antes = doc.data();
  const update = { updatedAt: new Date() };
  if (notas !== undefined) update.notas = String(notas).slice(0, 20000);
  if (titulo !== undefined) update.titulo = String(titulo).trim().slice(0, 120) || antes.titulo;
  if (estado !== undefined) {
    if (!['abierta', 'cerrada'].includes(estado)) throw new Error('Estado inválido');
    update.estado = estado;
    if (estado === 'cerrada' && antes.estado !== 'cerrada') update.cerradaAt = new Date();
  }
  await ref.update(update);
  // Las notas se guardan solas mientras se escribe: al historial va solo abrir/cerrar.
  if (update.estado && update.estado !== antes.estado) {
    await registrar(db, { tipo: 'reunion', refId: id, titulo: `${update.titulo ?? antes.titulo} · ${antes.fecha}`, accion: update.estado === 'cerrada' ? 'cerró' : 'reabrió', quien: quienDe(agent) });
  }
  return { id, ...antes, ...update };
}

// Repaso: desde la reunión anterior a esta (por fecha) hasta hoy.
export async function repasoDeReunion(id, hoy) {
  const reuniones = await listarReuniones();
  const r = reuniones.find((x) => x.id === id);
  if (!r) return null;
  const anterior = reuniones.find((x) => x.id !== id && x.fecha < r.fecha);
  const desde = anterior ? new Date(`${anterior.fecha}T00:00:00-03:00`).getTime() : 0;
  const tareas = await listarTareas();
  return { reunion: r, anterior: anterior ? { id: anterior.id, fecha: anterior.fecha } : null, ...repaso(tareas, { desde, hoy }) };
}
