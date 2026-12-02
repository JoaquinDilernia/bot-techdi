// Espacio TechDI: textos, colores y cálculos de la vista (sin React).

export const ESTADOS = [
  { id: 'pendiente', label: 'Pendiente', color: '#64748b' },
  { id: 'en_curso',  label: 'En curso',  color: '#2563eb' },
  { id: 'revision',  label: 'Para revisar', color: '#d97706' },
  { id: 'hecha',     label: 'Hecha',     color: '#16a34a' },
];
export const ESTADO = Object.fromEntries(ESTADOS.map((e) => [e.id, e]));

export const PRIORIDADES = [
  { id: 'normal',  label: 'Normal' },
  { id: 'alta',    label: 'Alta' },
  { id: 'urgente', label: 'Urgente' },
];

export const COLORES_PROYECTO = ['#0f766e', '#2563eb', '#7c3aed', '#db2777', '#ea580c', '#ca8a04', '#16a34a', '#475569'];
const COLORES_PERSONA = ['#0f766e', '#7c3aed', '#db2777', '#2563eb', '#ea580c', '#16a34a'];

export const iniciales = (name = '') =>
  name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('') || '?';

// Color fijo por persona (según su id), para reconocerla de un vistazo.
export function colorPersona(id = '') {
  let h = 0;
  for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return COLORES_PERSONA[h % COLORES_PERSONA.length];
}

export const colorProyecto = (p) => p?.color || COLORES_PROYECTO[0];

// Firestore manda fechas como {_seconds} o string ISO.
export function aMs(v) {
  if (!v) return 0;
  if (typeof v === 'object' && '_seconds' in v) return v._seconds * 1000;
  if (typeof v === 'object' && 'seconds' in v) return v.seconds * 1000;
  return new Date(v).getTime() || 0;
}

export const hoyISO = (now = new Date()) => {
  const d = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 10);
};

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

// '2026-12-07' → 'dom 7 dic'
export function fechaCorta(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const f = new Date(y, m - 1, d);
  return `${DIAS[f.getDay()]} ${d} ${MESES[m - 1]}`;
}

// Estado del vencimiento respecto de hoy: 'vencida' | 'hoy' | 'pronto' (≤2 días) | ''.
export function vencimiento(t, hoy = hoyISO()) {
  if (!t?.vence || t.estado === 'hecha') return '';
  if (t.vence < hoy) return 'vencida';
  if (t.vence === hoy) return 'hoy';
  const dias = (new Date(t.vence) - new Date(hoy)) / 86400000;
  return dias <= 2 ? 'pronto' : '';
}

export function hace(ms, now = Date.now()) {
  const s = Math.max(0, (now - ms) / 1000);
  if (s < 60) return 'recién';
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  const d = Math.floor(s / 86400);
  return d === 1 ? 'ayer' : `hace ${d} días`;
}

// Filtros del tablero.
export function filtrarTareas(tareas, { persona = '', proyecto = '', texto = '' } = {}) {
  const q = texto.trim().toLowerCase();
  return tareas.filter((t) =>
    (!persona || (persona === 'sin' ? !t.responsableId : t.responsableId === persona)) &&
    (!proyecto || (proyecto === 'sin' ? !t.proyectoId : t.proyectoId === proyecto)) &&
    (!q || `${t.titulo} ${t.detalle ?? ''}`.toLowerCase().includes(q)));
}

const PESO = { urgente: 0, alta: 1, normal: 2 };

// Columnas del tablero: urgentes arriba, después por orden manual.
// "Hecha" muestra primero lo último terminado.
export function columnas(tareas) {
  const out = Object.fromEntries(ESTADOS.map((e) => [e.id, []]));
  for (const t of tareas) (out[t.estado] ?? out.pendiente).push(t);
  for (const id of Object.keys(out)) {
    out[id].sort(id === 'hecha'
      ? (a, b) => aMs(b.hechaAt) - aMs(a.hechaAt)
      : (a, b) => (PESO[a.prioridad] ?? 2) - (PESO[b.prioridad] ?? 2) || (a.orden ?? 0) - (b.orden ?? 0));
  }
  return out;
}

// Texto de una línea del historial: "estado: Pendiente → En curso".
export function describirCambio(c, { equipo = [], proyectos = [] } = {}) {
  const nombre = (id) => (id ? equipo.find((p) => p.id === id)?.name ?? '—' : 'nadie');
  const proyecto = (id) => (id ? proyectos.find((p) => p.id === id)?.nombre ?? '—' : 'ninguno');
  const valor = (v) => {
    if (c.campo === 'estado') return ESTADO[v]?.label ?? v;
    if (c.campo === 'responsableId' || c.campo === 'pedidoPorId') return nombre(v);
    if (c.campo === 'proyectoId') return proyecto(v);
    if (c.campo === 'vence') return v ? fechaCorta(v) : 'sin fecha';
    if (c.campo === 'archivada') return v ? 'sí' : 'no';
    if (v == null || v === '') return '—';
    const s = String(v);
    return s.length > 60 ? `${s.slice(0, 60)}…` : s;
  };
  const CAMPO = { titulo: 'título', detalle: 'detalle', estado: 'estado', prioridad: 'prioridad', responsableId: 'responsable', pedidoPorId: 'pedido por', proyectoId: 'proyecto', vence: 'vence', archivada: 'archivada' };
  if (c.campo === 'detalle') return 'editó el detalle';
  return `${CAMPO[c.campo] ?? c.campo}: ${valor(c.antes)} → ${valor(c.despues)}`;
}

// Resumen por proyecto para las tarjetas: tareas abiertas, urgentes y vencidas.
export function resumenProyecto(proyectoId, tareas, tickets = [], hoy = hoyISO()) {
  const abiertas = tareas.filter((t) => t.proyectoId === proyectoId && t.estado !== 'hecha' && !t.archivada);
  return {
    abiertas: abiertas.length,
    urgentes: abiertas.filter((t) => t.prioridad === 'urgente').length,
    vencidas: abiertas.filter((t) => vencimiento(t, hoy) === 'vencida').length,
    tickets: tickets.filter((k) => k.proyectoId === proyectoId && !['resuelto', 'cerrado'].includes(k.estado)).length,
  };
}
