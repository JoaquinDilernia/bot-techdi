// Comandos del equipo TechDI por WhatsApp al bot (reglas puras, sin base).
//   "tarea: subir fotos a Selvaggio, urgente para el viernes" → tarea en el tablero
//   "mis pendientes" / "pendientes"                           → lista de lo abierto

const RE_TAREA = /^\s*(?:#?tarea|anot[aá](?:me|r)?|pendiente)\s*[:\-–,]?\s+([\s\S]{3,})$/i;
const RE_LISTA = /^\s*(?:mis\s+)?pendientes\s*[?!.]*\s*$/i;

export function leerComando(texto = '') {
  const t = String(texto ?? '');
  if (RE_LISTA.test(t)) return { tipo: 'lista' };
  const m = t.match(RE_TAREA);
  if (m) return { tipo: 'tarea', texto: m[1].trim() };
  return null;
}

const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// Busca por nombre completo o por primer nombre ("Sofi" → "Sofia Di lernia").
export function buscarPersona(nombre, equipo = []) {
  const n = norm(nombre);
  if (!n) return null;
  return equipo.find((p) => norm(p.name) === n)
    ?? equipo.find((p) => norm(p.name).split(/\s+/)[0].startsWith(n.slice(0, 3)) && n.length >= 3)
    ?? null;
}

export function buscarProyecto(nombre, proyectos = []) {
  const n = norm(nombre);
  if (!n) return null;
  return proyectos.find((p) => norm(p.nombre) === n)
    ?? proyectos.find((p) => norm(p.nombre).includes(n) || n.includes(norm(p.nombre).split(/[\s(]/)[0]))
    ?? null;
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

// Lo que extrajo Claude → campos válidos de una tarea. Si no se entiende algo,
// queda vacío (mejor sin proyecto que en el proyecto equivocado).
export function armarTarea(extraido = {}, { proyectos = [], equipo = [], autor, textoOriginal = '' } = {}) {
  const titulo = String(extraido.titulo ?? '').trim() || textoOriginal.trim();
  const responsable = extraido.responsable ? buscarPersona(extraido.responsable, equipo) : null;
  const proyecto = extraido.proyecto ? buscarProyecto(extraido.proyecto, proyectos) : null;
  return {
    titulo: titulo.slice(0, 200),
    detalle: textoOriginal.trim() !== titulo ? `Pedido por WhatsApp: "${textoOriginal.trim()}"` : '',
    prioridad: ['normal', 'alta', 'urgente'].includes(extraido.prioridad) ? extraido.prioridad : 'normal',
    vence: FECHA.test(String(extraido.vence ?? '')) ? extraido.vence : null,
    responsableId: responsable?.id ?? null,
    proyectoId: proyecto?.id ?? null,
    pedidoPorId: autor?.id ?? null,
  };
}

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const fecha = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return `${DIAS[new Date(y, m - 1, d).getDay()]} ${d}/${m}`;
};

export function textoConfirmacion(tarea, { proyectos = [], equipo = [] } = {}) {
  const partes = [
    proyectos.find((p) => p.id === tarea.proyectoId)?.nombre,
    tarea.responsableId ? `para ${equipo.find((p) => p.id === tarea.responsableId)?.name.split(' ')[0]}` : 'sin asignar',
    tarea.prioridad !== 'normal' ? tarea.prioridad : null,
    tarea.vence ? `vence ${fecha(tarea.vence)}` : null,
  ].filter(Boolean);
  return `✅ Anotado en el tablero: *${tarea.titulo}*\n${partes.join(' · ')}`;
}

const PESO = { urgente: 0, alta: 1, normal: 2 };

export function textoPendientes(persona, tareas = [], { proyectos = [], hoy } = {}) {
  const mias = tareas
    .filter((t) => !t.archivada && t.estado !== 'hecha' && t.responsableId === persona.id)
    .sort((a, b) => (PESO[a.prioridad] ?? 2) - (PESO[b.prioridad] ?? 2) || String(a.vence ?? '9').localeCompare(String(b.vence ?? '9')));
  if (!mias.length) return `🎉 ${persona.name.split(' ')[0]}, no tenés pendientes en el tablero.`;
  const lineas = mias.slice(0, 12).map((t) => {
    const marca = t.vence && hoy && t.vence < hoy ? '🔴' : t.prioridad === 'urgente' ? '🔥' : t.estado === 'en_curso' ? '▶️' : '•';
    const proy = proyectos.find((p) => p.id === t.proyectoId)?.nombre;
    return `${marca} ${t.titulo}${proy ? ` (${proy})` : ''}${t.vence ? ` — ${fecha(t.vence)}` : ''}`;
  });
  const resto = mias.length > 12 ? `\n…y ${mias.length - 12} más en el tablero.` : '';
  return `Tus pendientes (${mias.length}):\n${lineas.join('\n')}${resto}`;
}
