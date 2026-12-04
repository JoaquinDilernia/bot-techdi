// Consumo de IA de cada bot, leído de bot-<botId>_usage_logs (todos los bots
// comparten este Firestore).
//
// Sumar con agregaciones de Firestore pide un índice compuesto por colección
// (createdAt + costUSD) que la cuenta de servicio no puede crear. En cambio:
// los días ya cerrados no cambian, así que se leen UNA vez (solo el campo
// costUSD) y quedan en memoria; cada 5 min se relee solo el día de hoy.
// Al arrancar el server son ~17 mil lecturas en ALTORANCHO (~US$0,01).
import { rangosDias, inicioMesAR, resumirConsumo } from './consumoIa.logic.js';

const CACHE_HOY_MS = 5 * 60 * 1000;
const diasCerrados = new Map(); // `${botId}|${dia}` → usd (no cambian)
const hoyCache = new Map();     // botId → { at, dia, usd }

const coleccion = (botId) => `bot-${botId}_usage_logs`;
const BOT_DE_COLECCION = /^bot-([a-z0-9-]+)_usage_logs$/;

// Casi nunca cambia: se cachea 10 min. Si falla devuelve [] para que el gasto
// de los proyectos se muestre igual (solo se pierde el selector del editor).
const BOTS_MS = 10 * 60 * 1000;
let botsCache = null; // { at, bots }
export async function listarBots(db, now = new Date()) {
  if (botsCache && now.getTime() - botsCache.at < BOTS_MS) return botsCache.bots;
  try {
    const cols = await db.listCollections();
    const bots = cols.map(c => BOT_DE_COLECCION.exec(c.id)?.[1]).filter(Boolean).sort();
    botsCache = { at: now.getTime(), bots };
    return bots;
  } catch (err) {
    console.error('[consumo-ia] listarBots:', err.message);
    return botsCache?.bots ?? [];
  }
}

async function sumar(db, botId, desde, hasta) {
  const snap = await db.collection(coleccion(botId))
    .where('createdAt', '>=', desde)
    .where('createdAt', '<', hasta)
    .select('costUSD')
    .get();
  return snap.docs.reduce((s, d) => s + (Number(d.get('costUSD')) || 0), 0);
}

async function usdDelDia(db, botId, rango, esHoy, now) {
  if (esHoy) {
    const hit = hoyCache.get(botId);
    if (hit && hit.dia === rango.dia && now.getTime() - hit.at < CACHE_HOY_MS) return hit.usd;
    const usd = await sumar(db, botId, rango.desde, rango.hasta);
    hoyCache.set(botId, { at: now.getTime(), dia: rango.dia, usd });
    return usd;
  }
  const key = `${botId}|${rango.dia}`;
  if (!diasCerrados.has(key)) diasCerrados.set(key, await sumar(db, botId, rango.desde, rango.hasta));
  return diasCerrados.get(key);
}

// null si el bot no tiene gasto o Firestore falla: la UI no muestra la caja.
export async function consumoDeBot(db, botId, now = new Date()) {
  try {
    // 30 días para el gráfico, o más si el mes empezó antes (meses de 31 días).
    const diasMes = Math.ceil((now.getTime() - inicioMesAR(now).getTime()) / 86400000);
    const rangos = rangosDias(now, Math.max(30, diasMes));
    const usd = await Promise.all(rangos.map((r, i) => usdDelDia(db, botId, r, i === rangos.length - 1, now)));
    const dias = rangos.map((r, i) => ({ dia: r.dia, usd: usd[i] }));
    const inicio = inicioMesAR(now).getTime();
    const mes = rangos.reduce((s, r, i) => s + (r.desde.getTime() >= inicio ? usd[i] : 0), 0);
    return dias.some(d => d.usd > 0) ? resumirConsumo({ now, mes, dias }) : null;
  } catch (err) {
    console.error(`[consumo-ia] ${botId}:`, err.message);
    return null;
  }
}

export async function consumoPorProyecto(db, proyectos, now = new Date()) {
  const conBot = proyectos.filter(p => p.botId);
  const resumenes = await Promise.all(conBot.map(p => consumoDeBot(db, p.botId, now)));
  return Object.fromEntries(conBot.map((p, i) => [p.id, resumenes[i]]).filter(([, r]) => r));
}
