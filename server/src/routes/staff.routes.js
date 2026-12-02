import { Router } from 'express';
import { verificarStaff } from '../services/staff.service.js';

// La llaman los backends de los paneles (servidor a servidor), no el navegador.
const router = Router();

router.post('/verify', async (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    const r = await verificarStaff(email, password);
    if (r.bloqueado) return res.status(429).json({ ok: false, error: 'Demasiados intentos. Probá en 15 minutos.' });
    if (!r.ok) return res.status(401).json({ ok: false });
    res.json({ ok: true, email: r.email, name: r.name });
  } catch (err) {
    console.error('[staff] verify:', err.message);
    res.status(500).json({ ok: false });
  }
});

export default router;
