// Tablero de Organización desde la terminal (lo usa Claude para dejar registrado
// lo que se hace en cada bot). Queda en el historial como "Claude (TechDI)".
//
//   node scripts/tablero.mjs listar [--proyecto Selvaggio] [--todas]
//   node scripts/tablero.mjs hecha "Título" --proyecto Selvaggio [--detalle "…"] [--commit abc123]
//   node scripts/tablero.mjs nueva "Título" --proyecto PMC [--para Joaquín] [--prioridad alta] [--vence 2026-12-05] [--detalle "…"] [--estado en_curso]
//   node scripts/tablero.mjs mover <id> <pendiente|en_curso|revision|hecha> [--nota "…"]
//   node scripts/tablero.mjs comentar <id> "texto"
//   node scripts/tablero.mjs proyectos
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.env') });
const { initFirebase } = await import('../src/services/firebase.service.js');
initFirebase();
const { listarTareas, crearTarea, editarTarea, comentarTarea } = await import('../src/services/org.service.js');
const { getAllProjects } = await import('../src/services/project.service.js');
const { listUsers } = await import('../src/services/auth.service.js');
const { buscarPersona, buscarProyecto } = await import('../src/services/equipoWhatsapp.logic.js');

const QUIEN = { id: null, name: 'Claude (TechDI)' };
const [cmd, ...resto] = process.argv.slice(2);
const pos = [];
const op = {};
for (let i = 0; i < resto.length; i++) {
  if (resto[i].startsWith('--')) {
    const k = resto[i].slice(2);
    op[k] = resto[i + 1] && !resto[i + 1].startsWith('--') ? resto[++i] : true;
  } else pos.push(resto[i]);
}

const proyectos = await getAllProjects();
const equipo = await listUsers();
const proyectoId = () => {
  if (!op.proyecto) return null;
  const p = buscarProyecto(op.proyecto, proyectos);
  if (!p) { console.error(`No encontré el proyecto "${op.proyecto}". Hay: ${proyectos.map((x) => x.nombre).join(', ')}`); process.exit(1); }
  return p.id;
};
const nombreProy = (id) => proyectos.find((p) => p.id === id)?.nombre ?? '—';
const nombrePers = (id) => equipo.find((p) => p.id === id)?.name.split(' ')[0] ?? 'sin asignar';
const linea = (t) => `${t.id}  [${t.estado}]${t.prioridad !== 'normal' ? ` (${t.prioridad})` : ''}  ${t.titulo}  · ${nombreProy(t.proyectoId)} · ${nombrePers(t.responsableId)}${t.vence ? ` · vence ${t.vence}` : ''}`;
const detalle = () => [op.detalle, op.commit ? `Commit: ${op.commit}` : null].filter(Boolean).join('\n');

switch (cmd) {
  case 'listar': {
    const pid = proyectoId();
    const ts = (await listarTareas()).filter((t) => (op.todas || t.estado !== 'hecha') && (!pid || t.proyectoId === pid));
    console.log(ts.map(linea).join('\n') || 'Sin tareas.');
    break;
  }
  case 'proyectos':
    console.log(proyectos.map((p) => `${p.id}  ${p.nombre} (${p.estado})`).join('\n'));
    break;
  case 'hecha':
  case 'nueva': {
    if (!pos[0]) { console.error('Falta el título'); process.exit(1); }
    const para = op.para ? buscarPersona(op.para, equipo) : (cmd === 'hecha' ? buscarPersona('Joaquín', equipo) : null);
    const t = await crearTarea({
      titulo: pos[0], detalle: detalle(), proyectoId: proyectoId(),
      estado: cmd === 'hecha' ? 'hecha' : (op.estado ?? 'pendiente'),
      prioridad: op.prioridad ?? 'normal', vence: op.vence ?? null,
      responsableId: para?.id ?? null,
    }, QUIEN);
    console.log('OK', linea(t));
    break;
  }
  case 'mover': {
    const [id, estado] = pos;
    const t = await editarTarea(id, { estado }, QUIEN);
    if (!t) { console.error('No existe esa tarea'); process.exit(1); }
    if (op.nota) await comentarTarea(id, op.nota, QUIEN);
    console.log('OK', linea(t));
    break;
  }
  case 'comentar': {
    const ok = await comentarTarea(pos[0], pos[1], QUIEN);
    console.log(ok ? 'OK' : 'No existe esa tarea');
    break;
  }
  default:
    console.log('Uso: listar | proyectos | hecha "título" --proyecto X | nueva "título" --proyecto X | mover <id> <estado> | comentar <id> "texto"');
}
process.exit(0);
