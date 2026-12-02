import { Router } from 'express';
import { listUsers } from '../services/auth.service.js';
import {
  listarTareas, crearTarea, editarTarea, comentarTarea,
  actividadDe, actividadDeProyecto, actividadReciente,
  listarReuniones, crearReunion, editarReunion, repasoDeReunion,
} from '../services/org.service.js';

// /api/org — Organización interna de TechDI (equipo: admin y atención al cliente).
const router = Router();

const hoyAR = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const handle = (fn) => async (req, res) => {
  try { await fn(req, res); } catch (err) {
    const esValidacion = /inválid|necesita|vacío/i.test(err.message);
    res.status(esValidacion ? 400 : 500).json({ error: err.message });
  }
};

router.get('/equipo', handle(async (req, res) => {
  const users = await listUsers();
  res.json({ equipo: users.filter((u) => u.role !== 'operador').map((u) => ({ id: u.id, name: u.name, role: u.role })) });
}));

router.get('/tareas', handle(async (req, res) => {
  res.json({ tareas: await listarTareas({ archivadas: req.query.archivadas === '1' }) });
}));
router.post('/tareas', handle(async (req, res) => {
  res.status(201).json({ tarea: await crearTarea(req.body ?? {}, req.agent) });
}));
router.patch('/tareas/:id', handle(async (req, res) => {
  const tarea = await editarTarea(req.params.id, req.body ?? {}, req.agent);
  if (!tarea) return res.status(404).json({ error: 'Tarea no encontrada' });
  res.json({ tarea });
}));
router.post('/tareas/:id/comentarios', handle(async (req, res) => {
  const ok = await comentarTarea(req.params.id, req.body?.texto, req.agent);
  if (!ok) return res.status(404).json({ error: 'Tarea no encontrada' });
  res.status(201).json({ ok: true });
}));
router.get('/tareas/:id/actividad', handle(async (req, res) => {
  res.json({ actividad: await actividadDe(req.params.id) });
}));

router.get('/actividad', handle(async (req, res) => {
  const { proyectoId } = req.query;
  res.json({ actividad: proyectoId ? await actividadDeProyecto(String(proyectoId)) : await actividadReciente() });
}));

router.get('/reuniones', handle(async (req, res) => {
  res.json({ reuniones: await listarReuniones() });
}));
router.post('/reuniones', handle(async (req, res) => {
  res.status(201).json({ reunion: await crearReunion(req.body ?? {}, req.agent) });
}));
router.patch('/reuniones/:id', handle(async (req, res) => {
  const reunion = await editarReunion(req.params.id, req.body ?? {}, req.agent);
  if (!reunion) return res.status(404).json({ error: 'Reunión no encontrada' });
  res.json({ reunion });
}));
router.get('/reuniones/:id/repaso', handle(async (req, res) => {
  const r = await repasoDeReunion(req.params.id, hoyAR());
  if (!r) return res.status(404).json({ error: 'Reunión no encontrada' });
  res.json(r);
}));

export default router;
