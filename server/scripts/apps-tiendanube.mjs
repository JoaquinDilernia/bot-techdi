// Carga en el bot la info de las apps de Tiendanube y el área personal de Joaquín.
// node scripts/apps-tiendanube.mjs           → prueba respuestas sin guardar nada ni escribirle a nadie
// node scripts/apps-tiendanube.mjs --guardar → crea o actualiza (se puede repetir)
import 'dotenv/config';
import admin from 'firebase-admin';
import { getDb, initFirebase } from '../src/services/firebase.service.js';
import { getKnowledgeBasePrompt } from '../src/services/knowledge.service.js';
import { getActiveAreas } from '../src/services/area.service.js';
import { generateBotResponse } from '../src/services/claude.service.js';

const AREA = {
  id: 'joaquin_di_lernia', name: 'Joaquín Di Lernia', active: true, order: 5,
  description: 'TODO lo de las apps de TechDI para Tiendanube (Avisos Checkout, Envíos Ordenados y Elegí tu Regalo): soporte, fallas, cobros, bajas, dudas antes de instalar o pedidos de mejoras, sea o no cliente. Tiene prioridad sobre las demás áreas cuando el tema es una de esas apps. No usar para otros servicios, ni para apps a medida.',
};

const ITEMS = {
  'app-avisos-checkout': { title: 'App de Tiendanube: Avisos Checkout', order: 31, content: `App propia de TechDI para tiendas de Tiendanube. Muestra avisos en el checkout y en la confirmación de la compra.
- Precio: $7.990 por mes, por Mercado Pago. 14 días de prueba gratis desde que se instala.
- Dónde aparece: en los datos de envío, en el pago o en la confirmación de la compra.
- Cuándo aparece: siempre, o según el medio de pago elegido, la forma de entrega, el monto o la fecha.
- Se elige texto, ícono, colores, tamaño y bordes, con vista previa. Trae plantillas: demora por feriado, factura A, transferencia, horarios de retiro, cambios, WhatsApp y otras.
- Los botones (por ejemplo a WhatsApp) solo pueden ir en la confirmación: Tiendanube no permite links antes del pago.
Si no ve su aviso: 1) que esté prendido y haya tocado "Publicar cambios"; 2) esperar un minuto y abrir el checkout en una ventana de incógnito; 3) revisar "Cuándo se muestra": si depende del pago o la entrega, aparece recién cuando el cliente elige esa opción.` },
  'app-envios-ordenados': { title: 'App de Tiendanube: Envíos Ordenados', order: 32, content: `App propia de TechDI para tiendas de Tiendanube. En el checkout junta las opciones de envío en grupos que se abren y cierran: retiro en el local, retiro en punto de correo y envío a domicilio.
- Precio: $9.990 por mes, por Mercado Pago. 14 días de prueba gratis desde que se instala.
- Muestra el precio y la fecha de cada opción, y marca cuál es la más barata y cuál la más rápida.
- Se cambian títulos, íconos, colores, orden, tamaño y etiquetas, con vista previa.
- No cambia los precios de envío ni agrega correos: ordena los que la tienda ya tiene.
Si no ve los envíos agrupados: 1) que esté prendida y haya tocado "Guardar y publicar"; 2) tiene que haber al menos dos opciones de envío para esa dirección; 3) esperar un minuto y abrir el checkout en incógnito.
Una opción en "Otras opciones": la app no reconoció si es a domicilio o de retiro. Nunca se esconde. Pedir el nombre exacto de esa opción y pasarlo a Joaquín.
Aparece un envío ya elegido: es el domicilio más barato, así se ve el total desde el principio. El cliente lo puede cambiar, y la tienda lo apaga en "Qué se muestra".
Un grupo sin "Más rápido": se muestra solo si todas las opciones del grupo informan la fecha.` },
  'app-elegi-tu-regalo': { title: 'App de Tiendanube: Elegí tu Regalo', order: 33, content: `App propia de TechDI para tiendas de Tiendanube. Cuando la compra llega a un monto, el cliente elige su regalo entre los productos que definió la tienda.
- Precio: $9.990 por mes, por Mercado Pago. 14 días de prueba gratis desde que se instala.
- Hasta 5 montos, con hasta 8 productos para elegir en cada uno. Si el producto tiene variantes, el cliente elige cuál.
- Se puede limitar a ciertas categorías. Se cambian textos, colores y tipografía, con vista previa.
- El regalo entra al carrito con su precio y se descuenta entero. Si la compra baja del monto, se va solo.
- Para llegar al monto suman los productos, antes de cupones y sin el envío. Los regalos no suman.
Si no ve el regalo: 1) que esté prendida y haya tocado "Guardar y publicar"; 2) que la compra llegue al monto y el producto tenga stock; 3) esperar un minuto y abrir la tienda en incógnito.` },
  'apps-tiendanube-atencion': { title: 'Apps de Tiendanube: cómo atender y derivar', order: 30, content: `TechDI tiene tres apps propias para Tiendanube: Avisos Checkout, Envíos Ordenados y Elegí tu Regalo. No son desarrollos a medida: tienen precio fijo.
Estado: Avisos Checkout y Envíos Ordenados están en aprobación de Tiendanube; Elegí tu Regalo está en pruebas. Ninguna se puede instalar todavía desde la tienda de aplicaciones. Si alguien la quiere instalar, contárselo y ofrecer que Joaquín le avise. No prometer una fecha.
Bienvenida: al registrarse en una app reciben un mensaje nuestro. Si contestan, ya tienen la app instalada: ayudar con esa app, sin venderla de nuevo.
En las tres se elige la tipografía: por defecto usan la de la tienda.
REGLAS PARA ESTAS APPS (valen por encima de las reglas generales):
- El precio SÍ se dice: es el que figura en la ficha de cada app. No ofrecer demo ni hacer el relevamiento de clientes nuevos.
- Primero intentar resolver con esta información. Si es una falla, pedir el nombre o la dirección de la tienda y una captura.
- Si no se resuelve, si hay un problema de cobro, si piden una persona o un cambio en la app: derivar SIEMPRE a Joaquín con [ESCALAR_JOAQUIN_DI_LERNIA]. Nunca con [ESCALAR_LEADS] ni [ESCALAR_SOPORTE], y no crear ticket.
- Si además preguntan por otro servicio de TechDI (bots, webs, sistemas), eso sigue el camino normal.
Se usan desde el administrador de Tiendanube, sin otra contraseña. Al entrar por primera vez piden nombre, email y teléfono.
Suscripción: se activa y se cancela desde la app, en "Suscripción". Al cancelar se sigue usando hasta que termina lo ya pagado. Si se desinstala, también se cancela. Si termina la prueba y no hay suscripción, la app deja de mostrarse en el checkout; la configuración queda guardada.
Datos: no guardamos datos de los clientes de la tienda ni de tarjetas; el pago lo maneja Mercado Pago.
Nunca pedir contraseñas ni datos de tarjeta. Ayuda escrita: apps.techdi.com.ar/ayuda` },
};

await initFirebase();
const db = getDb();
if (process.argv.includes('--guardar')) {
  const ahora = new Date(), lote = db.batch();
  const poner = async (ref, datos) => lote.set(ref, { ...datos, ...((await ref.get()).exists ? {} : { createdAt: ahora }), updatedAt: ahora }, { merge: true });
  await poner(db.collection('bot-techdi_areas').doc(AREA.id), AREA);
  for (const [id, item] of Object.entries(ITEMS)) await poner(db.collection('bot-techdi_knowledge_base').doc(id), { ...item, category: 'Apps Tiendanube', active: true });
  lote.update(db.collection('bot-techdi_agents').doc('joaquin@techdi.com.ar'), { areaIds: admin.firestore.FieldValue.arrayUnion(AREA.id) });
  await lote.commit();
  console.log('Guardado');
} else {
  const [kb, areas, cfg] = await Promise.all([getKnowledgeBasePrompt(), getActiveAreas(), db.collection('bot-techdi_config').doc('bot_config').get()]);
  const guardada = areas.some((a) => a.id === AREA.id);
  const knowledgeBase = guardada ? kb : [kb, ...Object.values(ITEMS).map((i) => `### ${i.title}\n${i.content}`)].join('\n\n');
  const ctx = { knowledgeBase, areas: guardada ? areas : [...areas, AREA], botConfig: cfg.data() ?? {}, availableLabels: ['Consulta', 'Reclamo', 'Cliente nuevo'] };
  console.log(guardada ? 'Probando lo guardado' : 'Probando sin guardar');
  const casos = [
    ['¿Cuánto sale la app de envíos ordenados para tiendanube?', []],
    ['Instalé Avisos Checkout y no veo el aviso', []],
    ['Ya hice todo eso y sigue sin aparecer. Mi tienda es ropaluna.com', [{ role: 'user', content: 'Instalé Avisos Checkout y no veo el aviso' }, { role: 'assistant', content: 'Fijate que esté prendido, que hayas tocado "Publicar cambios", probá en incógnito y revisá "Cuándo se muestra".' }]],
    ['Me cobraron dos veces la app Envíos Ordenados, quiero hablar con alguien', []],
    ['Hola, no me aparece el regalo en el carrito', [{ role: 'assistant', content: 'Hola Ana, soy el asistente de TechDI. Ya tenés Elegí tu Regalo instalada en tu tienda, con 14 días de prueba gratis. Si tenés alguna duda para configurarla, escribime por acá y te ayudo. Si hace falta, te paso con Joaquín.' }]],
    ['Hola, quiero un bot de whatsapp para mi restaurante La Parra. Me pasás con alguien?', []],
  ];
  const r = await Promise.all(casos.map(([t, h]) => generateBotResponse(t, h, ctx).catch((e) => `ERROR ${e.message}`)));
  r.forEach((x, i) => console.log(`\n> ${casos[i][0]}\n${x}`));
}
process.exit(0);
