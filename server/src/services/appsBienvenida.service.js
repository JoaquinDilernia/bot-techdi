import crypto from 'crypto';
import { getDb } from './firebase.service.js';
import { sendWhatsAppTemplate } from './meta.service.js';
import { getAllTemplates, syncTemplateStatuses } from './template.service.js';
import { getOrCreateConversation, appendMessage, updateMessageStatus, updateConversationStatus } from './conversation.service.js';
import { toWaContactId } from './phone.js';
import { PLANTILLA, revisarPedido, textoDe } from './appsBienvenida.logic.js';

const COLLECTION = 'bot-techdi_apps_bienvenidas';
const aprobada = async () => (await getAllTemplates()).some(t => t.name === PLANTILLA.name && t.metaStatus === 'APPROVED');

/** Devuelve el código HTTP: 200 mandada (ahora o antes), 422 datos que no sirven, 503 plantilla sin aprobar, 502 falló Meta. */
export async function mandarBienvenida(pedido) {
  const p = revisarPedido(pedido, toWaContactId);
  if (!p) return 422;
  if (!(await aprobada())) {
    await syncTemplateStatuses();
    if (!(await aprobada())) return 503;
  }
  // create() falla si ya existe: así dos pedidos iguales nunca mandan dos mensajes.
  const marca = getDb().collection(COLLECTION).doc(p.id);
  try {
    await marca.create({ contactId: p.contactId, createdAt: new Date() });
  } catch (err) {
    if (err.code === 6) return 200;
    throw err;
  }
  let waMsgId = null;
  try {
    waMsgId = await sendWhatsAppTemplate(p.contactId, PLANTILLA.name, PLANTILLA.language, p.params);
    if (!waMsgId) throw new Error('Meta no devolvió el mensaje');
  } catch (err) {
    console.error('[apps] Bienvenida', p.id, err.response?.data?.error?.message ?? err.message);
    await marca.delete();
    return 502;
  }
  // Ya salió: si falla guardar la charla no se reintenta, para no mandarla dos veces.
  try {
    const conv = await getOrCreateConversation(p.contactId, 'whatsapp', p.nombre);
    const msgId = crypto.randomUUID();
    // Va como mensaje del bot, no de una persona del equipo: así sigue la charla sabiendo qué app instaló.
    await appendMessage(p.contactId, { role: 'assistant', content: textoDe(p.params), msgId, msgStatus: 'sending' });
    await updateMessageStatus(p.contactId, msgId, 'sent', waMsgId);
    // Una charla nueva queda archivada hasta que conteste. Una que ya existía no se toca.
    if (!conv.messages?.length) await updateConversationStatus(p.contactId, 'bot_archived');
  } catch (err) {
    console.error('[apps] Bienvenida enviada, sin guardar en la charla', p.id, err.message);
  }
  return 200;
}
