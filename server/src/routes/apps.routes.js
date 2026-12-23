import { Router } from 'express';
import crypto from 'crypto';
import { mandarBienvenida } from '../services/appsBienvenida.service.js';

// La llama el servidor de las apps de Tiendanube (apps.techdi.com.ar) cuando una tienda se registra.
// Se autentica con el header x-apps-secret = APPS_SECRET. Sin esa variable, está apagada.
const router = Router();
const hash = (v) => crypto.createHash('sha256').update(String(v ?? '')).digest();

router.post('/bienvenida', async (req, res) => {
  const secreto = process.env.APPS_SECRET?.trim();
  if (!secreto || !crypto.timingSafeEqual(hash(req.get('x-apps-secret')), hash(secreto))) return res.status(401).json({ ok: false });
  try {
    const estado = await mandarBienvenida(req.body);
    res.status(estado).json({ ok: estado === 200 });
  } catch (err) {
    console.error('[apps] Bienvenida:', err.message);
    res.status(500).json({ ok: false });
  }
});

export default router;
