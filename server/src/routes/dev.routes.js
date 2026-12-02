import { Router } from 'express';
import crypto from 'crypto';
import { recibirAviso } from '../services/devRequests.js';

// /api/dev/aviso — lo llama el workflow de GitHub (claude-dev.yml) al terminar.
// Se autentica con el header x-dev-secret = DEV_WEBHOOK_SECRET.
const router = Router();

const igual = (a, b) => {
  const x = Buffer.from(String(a ?? '')), y = Buffer.from(String(b ?? ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

router.post('/aviso', async (req, res) => {
  const secret = process.env.DEV_WEBHOOK_SECRET;
  if (!secret || !igual(req.get('x-dev-secret'), secret)) return res.status(401).json({ error: 'No autorizado' });
  const { n, estado, prUrl, resumen } = req.body ?? {};
  if (!Number.isInteger(Number(n))) return res.status(400).json({ error: 'Falta n' });
  try {
    await recibirAviso({ n: Number(n), estado, prUrl, resumen });
    res.json({ ok: true });
  } catch (err) {
    console.error('[dev] Aviso:', err.message);
    res.status(500).json({ error: err.message });
  }
});

export default router;
