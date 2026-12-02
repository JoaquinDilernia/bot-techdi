import { getConversationHistory } from './conversation.service.js';
import { getOrCreateCustomer, updateCustomer } from './customer.service.js';
import { summarizeProspectOnboarding } from './claude.service.js';
import { finishProspectOnboarding } from './prospect.service.js';
import { listUsers } from './auth.service.js';
import { listarTareas, crearTarea } from './org.service.js';
import { buscarPersona } from './equipoWhatsapp.logic.js';

const hoyAR = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const BOT = { id: null, name: 'Bot de TechDI' };

// Ficha de alguien que escribió por su cuenta, guardada en las notas del contacto.
async function fichaLeadEntrante(contactId, contactName, channel) {
  const messages = (await getConversationHistory(contactId)).slice(-30);
  const summary = await summarizeProspectOnboarding(messages, {
    negocio: contactName || 'no lo dijo',
    offer: 'nada: nos escribió por su cuenta interesado en TechDI',
  });
  const customer = await getOrCreateCustomer(contactId, channel, contactName);
  const day = new Date().toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' });
  await updateCustomer(contactId, { agentNotes: [`Lead nuevo, ficha del bot (${day}):\n${summary}`, customer.agentNotes].filter(Boolean).join('\n\n') });
  return summary;
}

// Lead derivado al equipo comercial: ficha en las notas + tarea en el tablero
// para quien le toca, así nadie queda sin contestar (si ya hay una abierta
// para ese contacto, no se duplica).
export async function registrarLead({ contactId, contactName, channel = 'whatsapp', owner = null, onboarding = false }) {
  let ficha = '';
  try {
    ficha = onboarding
      ? (await finishProspectOnboarding(contactId, owner)) ?? ''
      : await fichaLeadEntrante(contactId, contactName, channel);
  } catch (err) {
    console.error('[lead] No se pudo armar la ficha de', contactId, err.message);
  }

  const marca = `Contacto: ${channel === 'instagram' ? 'Instagram ' : '+'}${contactId}`;
  const abiertas = await listarTareas();
  if (abiertas.some((t) => t.estado !== 'hecha' && String(t.detalle ?? '').includes(marca))) return;

  const persona = owner ? buscarPersona(owner.name, await listUsers()) : null;
  await crearTarea({
    titulo: `Contactar a ${contactName || contactId} (${onboarding ? 'prospecto que respondió' : 'lead nuevo'})`,
    detalle: `${marca}\nLo derivó el bot el ${new Date().toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' })}.\n\n${ficha || 'Sin ficha: leé la conversación en el bot.'}`,
    prioridad: 'alta',
    vence: hoyAR(),
    responsableId: persona?.id ?? null,
  }, BOT);
  console.log(`[lead] Tarea creada para ${contactId} → ${persona?.name ?? 'sin asignar'}`);
}
