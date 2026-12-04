import { Router } from 'express';
import { requireAtLeastAtencionCliente } from '../middleware/requireAuth.js';
import {
  getAllProjects, getProjectById, createProject, updateProject, deleteProject,
} from '../services/project.service.js';
import { listarBots, consumoPorProyecto } from '../services/consumoIa.service.js';
import { getDb } from '../services/firebase.service.js';

const router = Router();

router.get('/', async (req, res) => {
  try {
    res.json({ projects: await getAllProjects() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Antes de /:id. Gasto de IA de cada proyecto con bot (mes, hoy, disparado…).
router.get('/consumo-ia', async (req, res) => {
  try {
    const db = getDb();
    const [bots, proyectos] = await Promise.all([listarBots(db), getAllProjects()]);
    res.json({ bots, porProyecto: await consumoPorProyecto(db, proyectos) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Proyecto no encontrado' });
    res.json({ project });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', requireAtLeastAtencionCliente, async (req, res) => {
  const { nombre, empresa, descripcion, estado, contactos, links, color, botId } = req.body;
  if (!nombre?.trim() || !empresa?.trim()) return res.status(400).json({ error: 'nombre y empresa son requeridos' });
  try {
    const project = await createProject({
      nombre: nombre.trim(),
      empresa: empresa.trim(),
      descripcion: descripcion ?? '',
      estado: estado || 'activo',
      contactos: contactos ?? [],
      links: links ?? [],
      color: color ?? '',
      botId: botId ?? '',
    }, req.agent);
    res.status(201).json({ project });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', requireAtLeastAtencionCliente, async (req, res) => {
  try {
    const project = await updateProject(req.params.id, req.body, req.agent);
    res.json({ project });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', requireAtLeastAtencionCliente, async (req, res) => {
  try {
    await deleteProject(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
