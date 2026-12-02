import { listUsers } from './auth.service.js';
import { getAllProjects } from './project.service.js';
import { listarTareas, crearTarea } from './org.service.js';
import { extraerTarea } from './claude.service.js';
import { toWaContactId } from './phone.js';
import { leerComando, armarTarea, textoConfirmacion, textoPendientes } from './equipoWhatsapp.logic.js';

const hoyAR = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);

// Si el mensaje es de alguien del equipo (su WhatsApp está cargado en Usuarios)
// y es un comando ("tarea: …", "mis pendientes"), lo resuelve y devuelve el
// texto a contestar. Si no, null: el mensaje sigue el camino normal del bot.
export async function responderComandoEquipo(from, texto) {
  const comando = leerComando(texto);
  if (!comando) return null;
  const id = toWaContactId(from);
  const equipo = (await listUsers()).filter((u) => u.role !== 'operador');
  const persona = equipo.find((u) => u.telefono && toWaContactId(u.telefono) === id);
  if (!persona) return null;

  const proyectos = await getAllProjects();
  const quien = { id: persona.id, name: persona.name };

  if (comando.tipo === 'lista') {
    return textoPendientes(persona, await listarTareas(), { proyectos, hoy: hoyAR() });
  }

  let extraido = {};
  try {
    extraido = await extraerTarea(comando.texto, {
      hoy: hoyAR(),
      proyectos: proyectos.map((p) => p.nombre),
      equipo: equipo.map((p) => p.name),
      autor: persona.name,
    });
  } catch (err) {
    console.error('[equipo] No se pudo interpretar la tarea, se anota tal cual:', err.message);
  }
  const datos = armarTarea(extraido, { proyectos, equipo, autor: persona, textoOriginal: comando.texto });
  const tarea = await crearTarea(datos, quien);
  console.log(`[equipo] Tarea ${tarea.id} anotada por WhatsApp (${persona.name})`);
  return textoConfirmacion(tarea, { proyectos, equipo });
}
