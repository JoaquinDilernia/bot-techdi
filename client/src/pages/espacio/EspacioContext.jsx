import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { authFetch, BASE_URL } from '../../lib/api';

// Datos del espacio TechDI (equipo, proyectos, tareas, tickets), compartidos por
// todas sus pantallas. Se refrescan cada 20 s y al volver a la pestaña, así lo
// que cargan Sofi o Agus aparece solo.
const Ctx = createContext(null);
const REFRESCO_MS = 20000;

async function pedir(path, opts) {
  const r = await authFetch(BASE_URL + path, opts);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error ?? 'No se pudo guardar');
  return data;
}

export function EspacioProvider({ children }) {
  const [equipo, setEquipo] = useState([]);
  const [proyectos, setProyectos] = useState([]);
  const [tareas, setTareas] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [consumo, setConsumo] = useState({});   // projectId → resumen de gasto de IA
  const [bots, setBots] = useState([]);         // bots con usage_logs (para vincular)
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const vivo = useRef(true);

  const recargar = useCallback(async () => {
    // Aparte: la primera vez tarda unos segundos y no tiene que frenar el resto.
    pedir('/api/projects/consumo-ia').then((c) => {
      if (!vivo.current) return;
      setConsumo(c.porProyecto ?? {});
      setBots(c.bots ?? []);
    }).catch(() => {});
    try {
      const [e, p, t, k] = await Promise.all([
        pedir('/api/org/equipo'), pedir('/api/projects'), pedir('/api/org/tareas'),
        pedir('/api/tickets').catch(() => ({ tickets: [] })),
      ]);
      if (!vivo.current) return;
      setEquipo(e.equipo ?? []);
      setProyectos(p.projects ?? []);
      setTareas(t.tareas ?? []);
      setTickets(k.tickets ?? []);
      setError('');
    } catch (err) {
      if (vivo.current) setError(err.message);
    } finally {
      if (vivo.current) setCargando(false);
    }
  }, []);

  useEffect(() => {
    vivo.current = true;
    recargar();
    const id = setInterval(() => { if (!document.hidden) recargar(); }, REFRESCO_MS);
    const alVolver = () => { if (!document.hidden) recargar(); };
    document.addEventListener('visibilitychange', alVolver);
    return () => { vivo.current = false; clearInterval(id); document.removeEventListener('visibilitychange', alVolver); };
  }, [recargar]);

  async function crearTarea(datos) {
    const { tarea } = await pedir('/api/org/tareas', { method: 'POST', body: datos });
    setTareas((ts) => [...ts, tarea]);
    return tarea;
  }

  // Se ve al instante; si el servidor la rechaza, vuelve atrás.
  async function editarTarea(id, cambios) {
    const antes = tareas;
    setTareas((ts) => ts.map((t) => (t.id === id ? { ...t, ...cambios } : t)).filter((t) => !t.archivada));
    try {
      const { tarea } = await pedir(`/api/org/tareas/${id}`, { method: 'PATCH', body: cambios });
      setTareas((ts) => (tarea.archivada ? ts.filter((t) => t.id !== id) : ts.map((t) => (t.id === id ? tarea : t))));
      return tarea;
    } catch (err) {
      setTareas(antes);
      throw err;
    }
  }

  async function guardarProyecto(p) {
    const nuevo = !p.id;
    const { project } = await pedir('/api/projects' + (nuevo ? '' : `/${p.id}`), { method: nuevo ? 'POST' : 'PUT', body: p });
    setProyectos((ps) => (nuevo ? [...ps, project] : ps.map((x) => (x.id === project.id ? project : x))).sort((a, b) => a.nombre.localeCompare(b.nombre)));
    return project;
  }

  const valor = { equipo, proyectos, tareas, tickets, consumo, bots, cargando, error, recargar, crearTarea, editarTarea, guardarProyecto, pedir };
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export const useEspacio = () => useContext(Ctx);
export { pedir };
