import https from 'https';
import { historyToMessages, AGENT_PREFIX } from './historyMessages.js';
import { getDb } from './firebase.service.js';

const MODEL = 'claude-sonnet-5';
// Caché de prompt: escribir cuesta 1.25x la entrada (TTL 5 min), leer 0.1x.
const PRICING = { inputPerMTok: 2.00, outputPerMTok: 10.00, cacheWritePerMTok: 2.50, cacheReadPerMTok: 0.20 };

// Sonnet 5 puede anteponer bloques `thinking` al texto: leer content[0].text
// a ciegas devuelve undefined y deja al cliente sin respuesta (incidente
// ALTORANCHO 2026-09-01). Se juntan sólo los bloques de texto.
function extractText(response) {
  return (response.content ?? [])
    .filter(block => block.type === 'text')
    .map(block => block.text)
    .join('')
    .trim();
}

// Sonnet 5 piensa por defecto y ese razonamiento cuenta dentro de max_tokens:
// con 1024 una consulta larga podía quedarse sin texto (incidente LINEA126
// 2026-11-27). Una respuesta vacía nunca se manda en silencio.
export const BOT_REPLY_MAX_TOKENS = 8000;

export function extractReply(response) {
  const text = extractText(response);
  if (!text) {
    const err = new Error(`Claude respondió sin texto (stop_reason=${response.stop_reason ?? '?'}, output_tokens=${response.usage?.output_tokens ?? '?'})`);
    err.emptyReply = true;
    throw err;
  }
  if (response.stop_reason === 'max_tokens') console.warn(`[claude] Respuesta cortada por max_tokens (${response.usage?.output_tokens} tokens)`);
  return text;
}

function logUsage(usage, type) {
  if (!usage?.input_tokens && !usage?.cache_read_input_tokens) return;
  const cacheWrite = usage.cache_creation_input_tokens ?? 0;
  const cacheRead = usage.cache_read_input_tokens ?? 0;
  const costUSD =
    (usage.input_tokens / 1e6) * PRICING.inputPerMTok +
    (cacheWrite / 1e6) * PRICING.cacheWritePerMTok +
    (cacheRead / 1e6) * PRICING.cacheReadPerMTok +
    (usage.output_tokens / 1e6) * PRICING.outputPerMTok;
  getDb().collection('bot-techdi_usage_logs').add({
    service: 'claude',
    model: MODEL,
    inputTokens: usage.input_tokens, // sólo la parte NO cacheada
    cacheWriteTokens: cacheWrite,
    cacheReadTokens: cacheRead,
    outputTokens: usage.output_tokens,
    costUSD: Math.round(costUSD * 1e6) / 1e6,
    type,
    createdAt: new Date(),
  }).catch(err => console.error('[claude] Error logging usage to Firestore:', err.message));
}

function buildEscalationInstructions(areas = []) {
  if (!areas.length) {
    return `
IMPORTANTE — ESCALADA: Si la consulta requiere atención humana y no podés resolverla, usá el marcador [ESCALAR] en una línea separada.

IMPORTANTE — CIERRE: Si la consulta está completamente resuelta, empezá tu respuesta con [CERRAR].
Ejemplo: "[CERRAR] ¡Con mucho gusto! Si necesitás algo más, escribinos cuando quieras."`;
  }

  const lines = areas.map(a => `- [ESCALAR_${a.id.toUpperCase()}] — ${a.description}`).join('\n');

  return `
IMPORTANTE — ESCALADA: Cuando la consulta requiere atención humana, usá UNO de estos marcadores en una línea separada (NUNCA pongas otro texto en esa misma línea):
${lines}

Si la consulta requiere atención humana pero ninguna de las áreas de arriba encaja bien, usá [ESCALAR] sin especificar — no fuerces una de ellas si ninguna es la correcta.

El texto de tu respuesta (antes o después del marcador) es lo que le llega al cliente — avisale que lo derivás y que puede haber una pequeña demora. El marcador es invisible para el cliente.
Ejemplo correcto:
"Dale, te paso con el equipo que te puede ayudar mejor con esto. Puede tardar unos minutos, ¡pero te van a responder enseguida!
[ESCALAR_${areas[0].id.toUpperCase()}]"

IMPORTANTE — CIERRE: Si la consulta está completamente resuelta y el cliente se despidió, empezá tu respuesta con [CERRAR].
Ejemplo: "[CERRAR] ¡Con mucho gusto! Si necesitás algo más, escribinos cuando quieras."
Usá [CERRAR] solo cuando estés seguro de que la conversación terminó.`;
}

// Gente que escribe por su cuenta y todavía no es cliente: el bot responde lo
// que pregunta, hace un relevamiento corto y la pasa al equipo comercial con
// todo listo (la ficha queda en las notas y como tarea en el tablero).
function buildLeadInstructions(areas = []) {
  const leads = areas.find(a => a.id === 'leads');
  if (!leads) return '';
  return `

IMPORTANTE — CLIENTES NUEVOS: Cuando escribe alguien que todavía no es cliente (no figura un proyecto en su PERFIL) y le interesa algún servicio, pregunta precios o quiere saber qué hacemos:
1. Primero respondé lo que preguntó, con la información de la empresa. Si pregunta precio, explicá en una línea que depende de su operación y que se ve en una demo corta sin costo, sin dar números.
2. Después hacé un relevamiento corto, UNA pregunta por mensaje y salteando lo que ya contó: a qué se dedica el negocio (nombre y rubro); qué le gustaría resolver; cómo atiende o trabaja hoy (canales, volumen aproximado); con quién hablás (nombre); qué día y horario le queda bien para una demo de 15 minutos.
3. Derivá con [ESCALAR_LEADS] cuando ya sepas al menos el negocio y qué necesita, o antes si pide hablar con una persona, se impacienta o no quiere contestar. En ese mensaje poné solo una frase corta de agradecimiento (sin decir que lo pasás con alguien ni despedirte): el sistema le avisa enseguida quién del equipo lo va a contactar.
4. Si responde con algo cortito ("ok", "dale", "a"), no lo des por terminado: retomá con la pregunta que falta.
Si la persona ya es cliente (su PERFIL dice de qué proyecto es) y tiene un problema, eso es soporte, no un lead.`;
}

function buildTicketInstructions() {
  return `
IMPORTANTE — TICKETS DE SOPORTE: Cuando un cliente describe un problema técnico, un bug, o algo que no funciona bien en un desarrollo/sistema que TechDI le hizo, conversá primero para juntar un título breve y una descripción clara del problema (y si es evidente qué tan urgente es, mejor — si no, no importa). Antes o junto con el marcador, avisale EXPLÍCITAMENTE en tu texto que le estás generando un ticket de soporte — nunca lo hagas en silencio. Recién ahí, en una línea separada (invisible para el cliente), agregá:
[CREAR_TICKET:{"titulo":"...","descripcion":"...","prioridad":"baja|media|alta|urgente"}]
El JSON tiene que ser válido y tener exactamente esas 3 claves. Si todavía no tenés información suficiente para un título/descripción claros, seguí preguntando antes de usar el marcador — nunca lo generes con datos vacíos o inventados.`;
}

function callAnthropicAPIOnce(payload) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(payload);
    const req = https.request({
      hostname: 'api.anthropic.com',
      path: '/v1/messages',
      method: 'POST',
      headers: {
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
        'content-length': Buffer.byteLength(body),
      },
    }, res => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => {
        const data = Buffer.concat(chunks).toString('utf8');
        if (res.statusCode !== 200) {
          const err = new Error(`Anthropic API ${res.statusCode}: ${data}`);
          err.statusCode = res.statusCode;
          err.retryAfter = res.headers['retry-after'];
          return reject(err);
        }
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(new Error(`Failed to parse Anthropic response: ${data}`));
        }
      });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

const CLAUDE_MAX_RETRIES = 5;

async function callAnthropicAPI(payload) {
  let lastErr;
  for (let attempt = 1; attempt <= CLAUDE_MAX_RETRIES; attempt++) {
    try {
      return await callAnthropicAPIOnce(payload);
    } catch (err) {
      lastErr = err;
      const retryable = !err.statusCode || err.statusCode === 429 || err.statusCode === 529 || err.statusCode >= 500;
      if (!retryable || attempt === CLAUDE_MAX_RETRIES) throw err;
      const waitMs = err.retryAfter ? parseInt(err.retryAfter, 10) * 1000 : Math.min(1000 * 2 ** (attempt - 1), 15000);
      console.warn(`[claude] Retry ${attempt}/${CLAUDE_MAX_RETRIES} tras error: ${err.message} — esperando ${waitMs}ms`);
      await new Promise(r => setTimeout(r, waitMs));
    }
  }
  throw lastErr;
}

export async function generateConversationSummary(messages) {
  if (!messages?.length) return 'Sin mensajes para resumir.';
  const formatted = messages
    .map(m => {
      const who = m.role === 'user' ? 'Cliente' : m.role === 'admin' ? 'Agente' : 'Bot';
      return `${who}: ${m.content ?? ''}`;
    })
    .join('\n');

  const response = await callAnthropicAPI({
    model: MODEL,
    max_tokens: 2000,
    system: 'Generás resúmenes breves de conversaciones de atención al cliente en español rioplatense. Respondés SOLO con el resumen, sin encabezados ni listas.',
    messages: [{
      role: 'user',
      content: `Generá un resumen de 2 a 4 oraciones de esta conversación. Incluí: el motivo principal de la consulta y cómo terminó (resuelto, derivado a agente, pendiente).\n\nConversación:\n${formatted}`,
    }],
  });
  logUsage(response.usage, 'summary');
  return extractText(response).trim();
}

// Pedido del equipo por WhatsApp ("tarea: …") → campos de una tarea del tablero.
export async function extraerTarea(texto, { hoy, proyectos = [], equipo = [], autor }) {
  const response = await callAnthropicAPI({
    model: MODEL,
    max_tokens: 2000,
    system: 'Convertís pedidos internos del equipo de TechDI en tareas. Respondés SOLO con un objeto JSON, sin texto alrededor.',
    messages: [{
      role: 'user',
      content: `Hoy es ${hoy} (Argentina). Lo escribe ${autor}.
Proyectos: ${proyectos.join(', ') || 'ninguno'}.
Equipo: ${equipo.join(', ')}.

Pedido: """${texto}"""

Devolvé {"titulo": "<qué hay que hacer, corto y claro, empezando con un verbo>", "proyecto": "<nombre exacto de la lista o null>", "responsable": "<nombre de la lista si dice quién lo hace (\"yo\" = ${autor}), o null>", "prioridad": "normal|alta|urgente", "vence": "<AAAA-MM-DD si dice para cuándo, o null>"}.`,
    }],
  });
  logUsage(response.usage, 'tarea_whatsapp');
  const t = extractText(response);
  return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1));
}

export async function generateBotResponse(userMessage, conversationHistory, context = {}) {
  const { knowledgeBase = '', customerContext = null, availableLabels = [], botConfig = {}, imageData = null, areas = [] } = context;

  const systemContent = buildSystemPrompt(botConfig, knowledgeBase, customerContext, availableLabels, areas);
  const messages = buildMessages(conversationHistory, userMessage, imageData);

  const response = await callAnthropicAPI({
    model: MODEL,
    max_tokens: BOT_REPLY_MAX_TOKENS,
    system: systemContent,
    messages,
  });

  logUsage(response.usage, 'bot_reply');
  return extractReply(response);
}

function buildSystemPrompt(botConfig = {}, knowledgeBase, customerContext, availableLabels = [], areas = []) {
  const botName = botConfig.botName || 'Asistente';
  const businessName = botConfig.businessName || 'TechDI';
  const personality = botConfig.botPersonality ||
    `Respondés de forma amigable, natural y cercana — como lo haría una persona real del equipo.
Usás un tono cálido y profesional. Nunca robótico ni genérico.
Escribís en español rioplatense (vos, etc.) con claridad.
Si no sabés algo, lo decís honestamente y ofrecés derivar a la persona correcta.
Nunca inventás información sobre servicios, precios, plazos, procesos o links — solo usás los datos que te den. Si algo no está en la información que tenés, lo decís honestamente en vez de inventar o suponer.`;

  let prompt = `Sos el asistente virtual de ${businessName}. Tu nombre es ${botName}.\n${personality}`;
  prompt += `

FORMATO: Escribís para WhatsApp. Para negrita usá UN solo asterisco (*así*), nunca dos, y nada de títulos con #.`;
  prompt += buildEscalationInstructions(areas);
  prompt += buildTicketInstructions();
  prompt += buildLeadInstructions(areas);
  prompt += `

IMPORTANTE — MENSAJES DEL EQUIPO: Los mensajes que empiezan con "${AGENT_PREFIX}" los escribió alguien del equipo, no vos. Tomá lo que dicen como hecho (si dicen que ya resolvieron algo o que coordinaron una reunión, es así). Si el cliente solo agradece o confirma algo que el equipo ya resolvió, no vuelvas a derivar: respondé corto y cerrá con [CERRAR]. Nunca repitas ese prefijo en tu respuesta.`;
  prompt += `

AUDIOS: Los mensajes que empiezan con "[Audio transcripto]" son audios del cliente pasados a texto: respondé al contenido normalmente, como si lo hubiera escrito.`;
  if (knowledgeBase) {
    prompt += `\n\n--- INFORMACIÓN DE LA EMPRESA ---\n${knowledgeBase}`;
    prompt += `\n\nIMPORTANTE — USO DE ESTA INFORMACIÓN: Es TU ÚNICA fuente de verdad sobre servicios, precios, procesos y políticas. Antes de responder CUALQUIER consulta, revisá esta sección completa primero. Si algo aplica, compartilo directamente aunque el cliente no lo pida explícitamente. Si la consulta no está cubierta acá, NUNCA inventes ni supongas una respuesta — decí que no tenés esa info y ofrecé derivar a alguien del equipo.`;
  }
  if (availableLabels.length) {
    prompt += `\n\n--- ETIQUETAS ---\nDEBÉS etiquetar SIEMPRE esta conversación con al menos 1 etiqueta usando [LABEL:nombre] en tu respuesta (invisible para el cliente).
Etiquetas disponibles: ${availableLabels.join(', ')}.
Si ninguna aplica, creá una nueva con [NEW_LABEL:nombre] (ej: [NEW_LABEL:Consulta técnica]).
Guía:
- [LABEL:Lead] → interesado nuevo, todavía no es cliente.
- [LABEL:Consulta] → preguntas generales sobre servicios o funcionamiento.
- [LABEL:Soporte] → cliente existente con una duda o problema puntual.
- [LABEL:Reclamo] → queja o insatisfacción.
Podés combinar varias etiquetas si aplica.`;
  }

  // Caché de prompt: todo lo de arriba es igual para todos los contactos y va
  // en un bloque cacheado (~10% del costo); lo que depende del contacto va
  // aparte, al final. No meter nada variable en el primer bloque.
  const blocks = [{ type: 'text', text: prompt, cache_control: { type: 'ephemeral' } }];
  if (customerContext) blocks.push({ type: 'text', text: `--- PERFIL DEL CONTACTO ---\n${customerContext}` });
  return blocks;
}

function buildMessages(conversationHistory, newMessage, imageData = null) {
  const messages = historyToMessages(conversationHistory ?? []);
  if (imageData) {
    messages.push({
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: imageData.mimeType, data: imageData.base64 } },
        { type: 'text', text: newMessage || 'Describí esta imagen en el contexto de la consulta del cliente.' },
      ],
    });
  } else {
    messages.push({ role: 'user', content: newMessage });
  }
  return messages;
}

/**
 * Califica una tanda de negocios encontrados en Google Maps para la
 * prospección. Devuelve, en el mismo orden, `{ fit, score, reason, shortName }`:
 * `shortName` es el nombre limpio para saludar ("Pizzería Don Juan" en vez de
 * "Pizzería Don Juan | Delivery Palermo - Abierto 24hs"), que va como variable
 * de la plantilla. Si Claude devuelve algo que no se puede leer, se marca todo
 * como no calificado en vez de mandar mensajes a ciegas.
 */
export async function qualifyProspects(businesses, { rubro, zona, offer, criteria }) {
  if (!businesses?.length) return [];
  const list = businesses.map((b, i) => ({
    i,
    nombre: b.name,
    tipo: b.primaryType ?? null,
    direccion: b.address ?? null,
    web: b.website ?? null,
    rating: b.rating ?? null,
    reseñas: b.reviews ?? 0,
  }));

  const response = await callAnthropicAPI({
    model: MODEL,
    max_tokens: 4000,
    system: `Sos parte del equipo comercial de TechDI, una consultora de tecnología argentina (agentes de IA para WhatsApp e Instagram, agente de pauta para Meta Ads, sistemas a medida, webs y tiendas).
Calificás negocios encontrados en Google Maps para decidir si vale la pena escribirles ofreciendo: ${offer || 'nuestros servicios'}.
Criterios: que sea un negocio real y en funcionamiento del rubro buscado (no una cadena enorme ni una sucursal de una franquicia gigante, no un organismo público, no un particular), y ${criteria || "que por su tamaño (reseñas, web) tenga volumen de consultas como para que le sirva"}.
Respondés SOLO con un array JSON, sin texto alrededor.`,
    messages: [{
      role: 'user',
      content: `Rubro buscado: ${rubro}. Zona: ${zona}.

Negocios:
${JSON.stringify(list, null, 1)}

Para cada uno devolvé {"i": <índice>, "fit": true|false, "score": 1-5, "reason": "<motivo en una frase corta>", "shortName": "<nombre comercial limpio, sin sucursal, slogans ni horarios, máx 40 caracteres>"}.`,
    }],
  });
  logUsage(response.usage, 'prospect_qualify');

  let parsed = [];
  try {
    const text = extractText(response);
    const json = text.slice(text.indexOf('['), text.lastIndexOf(']') + 1);
    parsed = JSON.parse(json);
  } catch (err) {
    console.error('[claude] qualifyProspects devolvió JSON inválido:', err.message);
  }
  return businesses.map((b, i) => {
    const r = parsed.find(p => p?.i === i);
    if (!r) return { fit: false, score: 0, reason: 'No se pudo calificar', shortName: b.name };
    return {
      fit: !!r.fit,
      score: Number(r.score) || 0,
      reason: String(r.reason ?? '').slice(0, 200),
      shortName: String(r.shortName || b.name).slice(0, 40).trim(),
    };
  });
}

/** Resumen del onboarding que hizo el bot con un prospecto, para que el
    equipo comercial lo lea antes de escribirle. */
export async function summarizeProspectOnboarding(messages, { negocio, offer }) {
  const formatted = messages
    .filter(m => m.content)
    .map(m => `${m.role === 'user' ? 'Negocio' : m.role === 'admin' ? 'TechDI (plantilla)' : 'Bot'}: ${m.content}`)
    .join('\n');
  const response = await callAnthropicAPI({
    model: MODEL,
    max_tokens: 2000,
    system: 'Preparás fichas cortas para el equipo comercial de TechDI en español rioplatense. Respondés SOLO con la ficha, en líneas que empiezan con "- ", sin encabezados ni markdown.',
    messages: [{
      role: 'user',
      content: `Negocio: ${negocio}. Le ofrecimos: ${offer}.

Armá la ficha con lo que surgió en la conversación (si algo no lo dijo, poné "no lo dijo"):
- Quién habla (nombre y rol)
- Qué necesita o le interesa resolver
- Cómo trabaja hoy (canales, herramientas, volumen de consultas o pedidos)
- Cuándo le queda bien una llamada o demo
- Dudas, objeciones o temperatura (frío / tibio / caliente)

Conversación:
${formatted}`,
    }],
  });
  logUsage(response.usage, 'prospect_onboarding');
  return extractText(response).trim();
}
