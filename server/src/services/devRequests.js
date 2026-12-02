import axios from 'axios';
import admin from 'firebase-admin';
import { getDb } from './firebase.service.js';
import { toWaContactId } from './phone.js';
import { sendWhatsAppMessage } from './meta.service.js';
import { getAllProjects } from './project.service.js';
import { crearTarea, editarTarea, comentarTarea } from './org.service.js';
import { buscarProyecto } from './equipoWhatsapp.logic.js';
import {
  REPOS, buscarRepo, leerComandoDev, elegirPedido, tituloIssue, cuerpoIssue, textoEstado, TEXTO_AYUDA,
} from './devRequests.logic.js';

// Pedidos de desarrollo por WhatsApp → issue en GitHub → Claude Code (GitHub
// Actions, plan Max del dueño) abre un PR → aviso por WhatsApp → "aprobá #N".
// Solo el número guardado en bot-techdi_config/dev.ownerPhone puede usarlo.
// Secretos (solo en Railway): GITHUB_DEV_TOKEN, DEV_WEBHOOK_SECRET.

const CONFIG = () => getDb().collection('bot-techdi_config').doc('dev');
const PEDIDOS = () => getDb().collection('bot-techdi_dev');
const QUIEN = { id: null, name: 'Claude Code' };
export const LABEL = 'claude-dev';

const gh = () => {
  if (!process.env.GITHUB_DEV_TOKEN) throw new Error('Falta GITHUB_DEV_TOKEN en Railway');
  return axios.create({
    baseURL: 'https://api.github.com',
    timeout: 20000,
    headers: { Authorization: `Bearer ${process.env.GITHUB_DEV_TOKEN}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
  });
};

async function esDueño(from) {
  const cfg = (await CONFIG().get()).data() ?? {};
  return !!cfg.ownerPhone && toWaContactId(cfg.ownerPhone) === toWaContactId(from);
}

async function listarPedidos() {
  const snap = await PEDIDOS().orderBy('n', 'desc').limit(30).get();
  return snap.docs.map((d) => d.data());
}

async function siguienteNumero() {
  return getDb().runTransaction(async (tx) => {
    const ref = CONFIG();
    const n = ((await tx.get(ref)).data()?.contador ?? 0) + 1;
    tx.set(ref, { contador: n }, { merge: true });
    return n;
  });
}

const prNumero = (url) => Number(String(url ?? '').match(/\/pull\/(\d+)/)?.[1]) || null;

async function crearPedido(cmd) {
  const repo = buscarRepo(cmd.proyecto);
  if (!repo) return `No reconozco el proyecto "${cmd.proyecto}". Opciones: ${REPOS.map((r) => r.id).join(', ')}`;
  const api = gh();
  const n = await siguienteNumero();
  const titulo = tituloIssue(cmd.texto);
  await api.post(`/repos/${repo.repo}/labels`, { name: LABEL, color: 'd97757', description: 'Pedido de desarrollo por WhatsApp' }).catch(() => {});
  const { data: issue } = await api.post(`/repos/${repo.repo}/issues`, {
    title: `Pedido #${n}: ${titulo}`,
    body: cuerpoIssue({ n, texto: cmd.texto, repo }),
    labels: [LABEL],
  });

  let tareaId = null;
  try {
    const proyecto = repo.proyecto ? buscarProyecto(repo.proyecto, await getAllProjects()) : null;
    const tarea = await crearTarea({
      titulo: `Dev #${n}: ${titulo}`,
      detalle: `Pedido por WhatsApp para ${repo.nombre}:\n"${cmd.texto}"\n\nIssue: ${issue.html_url}`,
      proyectoId: proyecto?.id ?? null,
      estado: 'en_curso',
    }, QUIEN);
    tareaId = tarea.id;
  } catch (err) {
    console.error('[dev] No se pudo crear la tarea del tablero:', err.message);
  }

  await PEDIDOS().doc(String(n)).set({
    n, repoId: repo.id, repo: repo.repo, repoNombre: repo.nombre, base: repo.base, titulo, texto: cmd.texto,
    issue: issue.number, issueUrl: issue.html_url, estado: 'trabajando', prUrl: null, tareaId,
    creado: admin.firestore.FieldValue.serverTimestamp(),
  });
  console.log(`[dev] Pedido #${n} → ${repo.repo}#${issue.number}`);
  return `🛠️ Pedido *#${n}* en marcha en *${repo.nombre}*.\nClaude Code lo está trabajando en una rama aparte; te aviso acá cuando esté el PR (suele tardar entre 5 y 20 min).`;
}

async function corregir(cmd) {
  const p = (await listarPedidos()).find((x) => x.n === cmd.n);
  if (!p) return `No encontré el pedido #${cmd.n}.`;
  if (['aprobado', 'descartado'].includes(p.estado)) return `El pedido #${p.n} ya está ${p.estado}. Pedí uno nuevo con *dev ${p.repoId}: …*`;
  await gh().post(`/repos/${p.repo}/issues/${p.issue}/comments`, { body: `Corrección pedida por WhatsApp:\n\n${cmd.texto}` });
  await PEDIDOS().doc(String(p.n)).update({ estado: 'trabajando' });
  return `🔁 Le pasé la corrección al pedido *#${p.n}*. Te aviso cuando la suba.`;
}

async function aprobar(cmd) {
  const p = elegirPedido(cmd.n, await listarPedidos());
  if (!p) return cmd.n ? `No encontré el pedido #${cmd.n}.` : 'Decime cuál: *aprobá #N* (mandá *dev estado* para ver la lista).';
  if (p.estado !== 'listo' || !prNumero(p.prUrl)) return `El pedido #${p.n} todavía no tiene un PR listo (${p.estado}).`;
  await gh().put(`/repos/${p.repo}/pulls/${prNumero(p.prUrl)}/merge`, { merge_method: 'squash', commit_title: `Pedido #${p.n}: ${p.titulo}` });
  await PEDIDOS().doc(String(p.n)).update({ estado: 'aprobado' });
  if (p.tareaId) {
    await editarTarea(p.tareaId, { estado: 'hecha' }, QUIEN).catch(() => {});
    await comentarTarea(p.tareaId, `Aprobado por WhatsApp y mergeado a ${p.base}: ${p.prUrl}`, QUIEN).catch(() => {});
  }
  return `🚀 Pedido *#${p.n}* mergeado a \`${p.base}\`. El backend se despliega solo en Railway; si tocó un panel o una web, falta armar y subir el dist.`;
}

async function descartar(cmd) {
  const p = elegirPedido(cmd.n, await listarPedidos(), ['listo', 'trabajando', 'error']);
  if (!p) return 'Decime cuál: *descartá #N*.';
  const api = gh();
  if (prNumero(p.prUrl)) await api.patch(`/repos/${p.repo}/pulls/${prNumero(p.prUrl)}`, { state: 'closed' }).catch(() => {});
  await api.patch(`/repos/${p.repo}/issues/${p.issue}`, { state: 'closed', state_reason: 'not_planned' }).catch(() => {});
  await PEDIDOS().doc(String(p.n)).update({ estado: 'descartado' });
  if (p.tareaId) await editarTarea(p.tareaId, { archivada: true }, QUIEN).catch(() => {});
  return `🗑️ Pedido *#${p.n}* descartado. No se tocó nada en producción.`;
}

// Devuelve el texto a contestar, o null si no es un comando dev del dueño.
export async function responderComandoDev(from, texto) {
  const cmd = leerComandoDev(texto);
  if (!cmd || !(await esDueño(from))) return null;
  try {
    switch (cmd.tipo) {
      case 'pedido': return await crearPedido(cmd);
      case 'corregir': return await corregir(cmd);
      case 'aprobar': return await aprobar(cmd);
      case 'descartar': return await descartar(cmd);
      case 'estado': return textoEstado(await listarPedidos());
      default: return TEXTO_AYUDA;
    }
  } catch (err) {
    const detalle = err.response?.data?.message ?? err.message;
    console.error('[dev] Error:', detalle);
    return `⚠️ No pude hacerlo: ${detalle}`;
  }
}

// Aviso del workflow de GitHub cuando Claude Code termina (o falla).
export async function recibirAviso({ n, estado, prUrl, resumen }) {
  const ref = PEDIDOS().doc(String(n));
  const p = (await ref.get()).data();
  if (!p) throw new Error(`Pedido #${n} inexistente`);
  const cfg = (await CONFIG().get()).data() ?? {};
  const corto = String(resumen ?? '').trim().slice(0, 1200);

  if (estado === 'listo' && prUrl) {
    await ref.update({ estado: 'listo', prUrl });
    if (p.tareaId) {
      await editarTarea(p.tareaId, { estado: 'revision' }, QUIEN).catch(() => {});
      await comentarTarea(p.tareaId, `PR listo para revisar: ${prUrl}`, QUIEN).catch(() => {});
    }
    await sendWhatsAppMessage(cfg.ownerPhone, `✅ Pedido *#${n}* listo (${p.repoNombre})\n\n${corto || 'Sin resumen.'}\n\nPR: ${prUrl}\n\nRespondé *aprobá #${n}* para mergear y desplegar, *dev #${n}: …* para pedir cambios o *descartá #${n}*.`);
  } else {
    await ref.update({ estado: 'error' });
    if (p.tareaId) await comentarTarea(p.tareaId, `Claude Code no pudo terminar: ${corto || estado}`, QUIEN).catch(() => {});
    await sendWhatsAppMessage(cfg.ownerPhone, `⚠️ Pedido *#${n}* (${p.repoNombre}) no salió: ${corto || (estado === 'sin_cambios' ? 'no hizo cambios' : 'falló el proceso')}.\n${p.issueUrl}\nPodés mandar *dev #${n}: …* con más detalle o *descartá #${n}*.`);
  }
}
