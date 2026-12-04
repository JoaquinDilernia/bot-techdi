// Organización interna de TechDI: reglas puras (sin base) de tareas, historial y
// repaso de reuniones. Las usa org.service.js y se prueban en org.logic.test.js.

export const ESTADOS = ['pendiente', 'en_curso', 'revision', 'hecha'];
export const PRIORIDADES = ['normal', 'alta', 'urgente'];

// Campos que se guardan en el historial cuando cambian (con su nombre legible).
export const CAMPOS = {
  titulo: 'título',
  detalle: 'detalle',
  estado: 'estado',
  prioridad: 'prioridad',
  responsableId: 'responsable',
  pedidoPorId: 'pedido por',
  proyectoId: 'proyecto',
  vence: 'vence',
  archivada: 'archivada',
};

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const texto = (v, max) => String(v ?? '').trim().slice(0, max);
const idONull = (v) => (v ? String(v) : null);

// Valida y normaliza lo que llega del panel. `parcial` = PATCH (solo los campos presentes).
export function normalizarTarea(input = {}, { parcial = false } = {}) {
  const t = {};
  const has = (k) => Object.prototype.hasOwnProperty.call(input, k);
  if (!parcial || has('titulo')) {
    t.titulo = texto(input.titulo, 200);
    if (!t.titulo) throw new Error('La tarea necesita un título');
  }
  if (!parcial || has('detalle')) t.detalle = texto(input.detalle, 5000);
  if (!parcial || has('estado')) {
    t.estado = input.estado ?? 'pendiente';
    if (!ESTADOS.includes(t.estado)) throw new Error('Estado inválido');
  }
  if (!parcial || has('prioridad')) {
    t.prioridad = input.prioridad ?? 'normal';
    if (!PRIORIDADES.includes(t.prioridad)) throw new Error('Prioridad inválida');
  }
  for (const k of ['responsableId', 'pedidoPorId', 'proyectoId', 'reunionId']) {
    if (!parcial || has(k)) t[k] = idONull(input[k]);
  }
  if (!parcial || has('vence')) {
    t.vence = input.vence ? String(input.vence) : null;
    if (t.vence && !FECHA.test(t.vence)) throw new Error('Fecha inválida (AAAA-MM-DD)');
  }
  if (has('archivada')) t.archivada = Boolean(input.archivada);
  if (has('orden')) t.orden = Number(input.orden) || 0;
  return t;
}

// Lista de cambios {campo, antes, despues} entre dos versiones de una tarea.
export function diffTarea(antes = {}, despues = {}) {
  const cambios = [];
  for (const campo of Object.keys(CAMPOS)) {
    if (!Object.prototype.hasOwnProperty.call(despues, campo)) continue;
    const a = antes[campo] ?? null;
    const d = despues[campo] ?? null;
    if (a !== d) cambios.push({ campo, antes: a, despues: d });
  }
  return cambios;
}

// Al pasar a "hecha" se registra cuándo; si vuelve atrás, se borra.
export function marcasDeEstado(antes = {}, cambios = {}, ahora = new Date()) {
  if (!('estado' in cambios) || cambios.estado === antes.estado) return {};
  return cambios.estado === 'hecha' ? { hechaAt: ahora } : { hechaAt: null };
}

const ms = (v) => {
  if (!v) return 0;
  if (typeof v.toMillis === 'function') return v.toMillis();
  if (v instanceof Date) return v.getTime();
  if (typeof v === 'object' && '_seconds' in v) return v._seconds * 1000;
  return new Date(v).getTime() || 0;
};

// Repaso para una reunión: qué pasó desde la anterior y qué queda abierto por persona.
// `desde` = fecha de la reunión anterior (ms) o 0 si es la primera; `hoy` = 'AAAA-MM-DD'.
export function repaso(tareas, { desde = 0, hoy }) {
  const vivas = tareas.filter((t) => !t.archivada);
  const abiertas = vivas.filter((t) => t.estado !== 'hecha');
  const porResponsable = {};
  for (const t of abiertas) (porResponsable[t.responsableId ?? 'sin'] ??= []).push(t);
  const orden = (a, b) => PRIORIDADES.indexOf(b.prioridad) - PRIORIDADES.indexOf(a.prioridad) || String(a.vence ?? '9').localeCompare(String(b.vence ?? '9'));
  for (const k of Object.keys(porResponsable)) porResponsable[k].sort(orden);
  return {
    hechas: vivas.filter((t) => t.estado === 'hecha' && ms(t.hechaAt) >= desde),
    nuevas: vivas.filter((t) => ms(t.createdAt) >= desde),
    vencidas: abiertas.filter((t) => t.vence && hoy && t.vence < hoy).sort(orden),
    enRevision: abiertas.filter((t) => t.estado === 'revision'),
    porResponsable,
    totalAbiertas: abiertas.length,
  };
}

// Links de un proyecto: solo http(s), con nombre.
export function normalizarLinks(links) {
  if (!Array.isArray(links)) return [];
  return links
    .map((l) => ({ label: texto(l?.label, 60), url: texto(l?.url, 500) }))
    .filter((l) => l.url && /^https?:\/\//i.test(l.url))
    .map((l) => ({ ...l, label: l.label || l.url.replace(/^https?:\/\//i, '').split('/')[0] }))
    .slice(0, 12);
}

// Qué cambió al editar un proyecto, para el historial. botId vacío y ausente
// son lo mismo (los proyectos viejos no tienen el campo).
const CAMPOS_PROYECTO = { nombre: 'nombre', empresa: 'empresa', descripcion: 'descripción', estado: 'estado', contactos: 'contactos', links: 'links', color: 'color', botId: 'bot' };
export function cambiosProyecto(prev, update) {
  const norm = (k, v) => (k === 'botId' && !v ? null : v ?? null);
  return Object.keys(CAMPOS_PROYECTO)
    .filter((k) => k in update && JSON.stringify(norm(k, update[k])) !== JSON.stringify(norm(k, prev[k])))
    .map((k) => ({ campo: CAMPOS_PROYECTO[k], antes: typeof prev[k] === 'object' ? null : norm(k, prev[k]), despues: typeof update[k] === 'object' ? null : norm(k, update[k]) }));
}
