// Carga en el bot la info de las apps de Tiendanube y el área personal de Joaquín.
// node scripts/apps-tiendanube.mjs           → prueba respuestas sin guardar nada ni escribirle a nadie
// node scripts/apps-tiendanube.mjs --nuevo   → igual, pero con lo que dice este archivo en vez de lo guardado
// node scripts/apps-tiendanube.mjs --guardar → crea o actualiza (se puede repetir)
import 'dotenv/config';
import admin from 'firebase-admin';
import { getDb, initFirebase } from '../src/services/firebase.service.js';
import { getKnowledgeBasePrompt } from '../src/services/knowledge.service.js';
import { getActiveAreas } from '../src/services/area.service.js';
import { generateBotResponse } from '../src/services/claude.service.js';

const AREA = {
  id: 'joaquin_di_lernia', name: 'Joaquín Di Lernia', active: true, order: 5,
  description: 'TODO lo de las apps de TechDI para Tiendanube (Avisos Checkout, Envíos Ordenados, Elegí tu Regalo, Comprar con IA, Precios Programados y Sumá al Pedido): soporte, fallas, cobros, bajas, dudas antes de instalar o pedidos de mejoras, sea o no cliente. Tiene prioridad sobre las demás áreas cuando el tema es una de esas apps. No usar para otros servicios, ni para apps a medida.',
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
  'app-comprar-con-ia': { title: 'App de Tiendanube: Comprar con IA', order: 34, content: `App propia de TechDI para tiendas de Tiendanube. Suma un botón a la tienda que abre un chat al costado: el cliente cuenta qué busca, la IA le muestra productos con foto y precio, y los agrega al carrito desde ahí.
- Precio: $24.990 por mes, por Mercado Pago. 14 días de prueba gratis desde que se instala.
- Incluye 500 charlas por mes, y 100 en total durante la prueba. Una charla dura hasta 24 horas o 20 mensajes. Cuando se terminan, el botón se esconde hasta el mes siguiente. No se pueden comprar charlas extra.
- La IA ya está incluida: la tienda no necesita cuenta ni clave de ningún servicio de IA.
- Se cambian el botón, los textos, los colores, la tipografía y la pantalla de inicio, con banner, preguntas sugeridas y productos destacados. El panel tiene el chat real para probarlo antes de publicar, sin gastar charlas.
- Sobre envíos, cambios y pagos contesta solo lo que la tienda escribió en "Información de tu tienda". Si no sabe, puede mandar al WhatsApp o email de la tienda.
- Precios, fotos y stock salen de la tienda, no de la IA. No ofrece descuentos. Es una IA y se puede equivocar: el chat lo avisa.
- Estadísticas: charlas, productos agregados, lo que buscaron y no encontraron, y las últimas preguntas.
- No atiende WhatsApp ni Instagram, no cobra y no consulta pedidos: es un chat dentro de la tienda para elegir productos. Un bot de WhatsApp es otro servicio de TechDI.
Si no ve el botón: 1) que esté prendido y haya tocado "Guardar y publicar"; 2) esperar un minuto, abrir la tienda en incógnito y mover el mouse o tocar la pantalla; 3) mirar en "Estadísticas" si quedan charlas. En el checkout no aparece.
Si contesta mal algo de envíos o cambios: completar "Información de tu tienda" y probarlo en el panel.
Si no encuentra un producto: que esté visible y con stock, y sumarle etiquetas con las palabras que usan sus clientes.` },
  'app-precios-programados': { title: 'App de Tiendanube: Precios Programados', order: 35, content: `App propia de TechDI para tiendas de Tiendanube. Sube o baja muchos precios juntos, en el momento o en la fecha que elija la tienda, y permite volver atrás.
- Precio: $9.990 por mes, por Mercado Pago. 14 días de prueba gratis desde que se instala. Sin tope de cambios.
- Cambia toda la tienda, categorías o productos elegidos, por porcentaje o por un monto fijo: el precio, el promocional o los dos. Hasta 10.000 variantes por cambio.
- Redondeo: sin centavos, a $10, $100 o $1.000, o terminado en 90 o en 990.
- Antes de confirmar se ve el precio de hoy y el nuevo. En un cambio programado es una estimación: se calcula de nuevo a la hora del cambio.
- Se puede programar también cuándo vuelven los precios anteriores. Usa la hora argentina, con unos minutos de margen si hay muchos productos.
- No crea ofertas nuevas, no cambia listas mayoristas y no manda avisos por mail: el resultado se ve en "Tus cambios".
Cómo volver atrás: en "Tus cambios", tocar "Volver a los precios anteriores". Los precios que la tienda cambió después a mano quedan como están.
Si un producto no cambió: tocar "Ver detalle", ahí dice el motivo. No se cambia si no tiene precio, si quedaría en cero o si el promocional quedaría igual o más alto que el precio.
Si un cambio programado no se hizo: mirarlo en "Tus cambios". Si pasaron más de 2 horas de la hora elegida, no se aplica.
Antes de desinstalar tiene que volver a los precios anteriores: después no tenemos permiso y una vuelta programada no se hace. Si se vence la suscripción, las vueltas se hacen igual, pero no los cambios nuevos.
Si dice que quedó un precio mal: pedir la tienda, el producto y una captura, y derivar a Joaquín enseguida.` },
  'app-suma-al-pedido': { title: 'App de Tiendanube: Sumá al Pedido', order: 36, content: `App propia de TechDI para tiendas de Tiendanube. En el checkout, antes de pagar, ofrece un producto más y el cliente lo suma con un toque.
- Precio: $9.990 por mes, por Mercado Pago. 14 días de prueba gratis desde que se instala.
- Hasta 5 ofertas, en orden: se muestra una sola por vez, la primera que corresponda.
- Cuándo se ofrece: siempre, si el pedido tiene ciertos productos o categorías, o desde un monto.
- Con descuento por porcentaje o a precio normal. El descuento vale para una unidad. Si el producto tiene variantes, el cliente elige cuál.
- Nunca viene sumado de antes: siempre lo toca el cliente, y lo puede quitar.
- Se cambian textos, colores y tipografía, con vista previa. Las estadísticas muestran cuántas veces se vio y se sumó en 30 días; sumar no quiere decir que se pagó.
- Aparece solo en el checkout: en la computadora, debajo de los productos del pedido; en el celular, después de los datos de contacto y antes de los medios de pago. No aparece en la página del producto ni en el carrito.
Si no ve la oferta: 1) que esté prendida y haya tocado "Guardar y publicar"; 2) que el producto ofrecido tenga stock, esté visible y no esté ya en el pedido; 3) que el pedido cumpla lo elegido en cuándo se ofrece; 4) esperar un minuto y abrir el checkout en incógnito.
Si el producto se fue solo: el pedido dejó de cumplir la condición del descuento. El cliente lo puede sumar a precio normal.
Si hay un cupón cargado, en el paso de pago no se ofrece ni se quita: se saca desde el carrito.` },
  'apps-tiendanube-atencion': { title: 'Apps de Tiendanube: cómo atender y derivar', order: 30, content: `TechDI tiene seis apps propias para Tiendanube: Avisos Checkout, Envíos Ordenados, Elegí tu Regalo, Comprar con IA, Precios Programados y Sumá al Pedido. No son desarrollos a medida: tienen precio fijo.
Estado: las seis están en aprobación de Tiendanube. Ninguna se puede instalar todavía desde la tienda de aplicaciones. Si alguien la quiere instalar, contárselo y ofrecer que Joaquín le avise. No prometer una fecha.
Bienvenida: al registrarse en una app reciben un mensaje nuestro. Si contestan, ya tienen la app instalada: ayudar con esa app, sin venderla de nuevo.
En todas menos Precios Programados se elige la tipografía: por defecto usan la de la tienda. Precios Programados no muestra nada en la tienda.
REGLAS PARA ESTAS APPS (valen por encima de las reglas generales):
- El precio SÍ se dice: es el que figura en la ficha de cada app. No ofrecer demo ni hacer el relevamiento de clientes nuevos.
- Primero intentar resolver con esta información. Si es una falla, pedir el nombre o la dirección de la tienda y una captura.
- Si no se resuelve, si hay un problema de cobro, si piden una persona o un cambio en la app: derivar SIEMPRE a Joaquín con [ESCALAR_JOAQUIN_DI_LERNIA]. Nunca con [ESCALAR_LEADS] ni [ESCALAR_SOPORTE], y no crear ticket.
- Si además preguntan por otro servicio de TechDI (bots, webs, sistemas), eso sigue el camino normal.
Se usan desde el administrador de Tiendanube, sin otra contraseña. Al entrar por primera vez piden nombre, email y teléfono.
Suscripción: se activa y se cancela desde la app, en "Suscripción". Al cancelar se sigue usando hasta que termina lo ya pagado. Si se desinstala, también se cancela. Si termina la prueba y no hay suscripción, la app deja de mostrarse en la tienda; la configuración queda guardada.
Datos: no guardamos tarjetas; el pago lo maneja Mercado Pago. Avisos Checkout, Envíos Ordenados, Elegí tu Regalo, Precios Programados y Sumá al Pedido no guardan datos de los clientes de la tienda. Comprar con IA guarda 30 días las preguntas del chat, con emails, teléfonos y documentos tapados. Los detalles están en apps.techdi.com.ar/privacidad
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
  const guardada = !process.argv.includes('--nuevo') && areas.some((a) => a.id === AREA.id);
  const knowledgeBase = guardada ? kb : [kb, ...(process.argv.includes('--nuevo') ? ['Lo que sigue reemplaza cualquier dato anterior sobre las apps de Tiendanube.'] : []), ...Object.values(ITEMS).map((i) => `### ${i.title}\n${i.content}`)].join('\n\n');
  const ctx = { knowledgeBase, areas: guardada ? areas : [...areas.filter((a) => a.id !== AREA.id), AREA], botConfig: cfg.data() ?? {}, availableLabels: ['Consulta', 'Reclamo', 'Cliente nuevo'] };
  console.log(guardada ? 'Probando lo guardado' : 'Probando sin guardar');
  const casos = [
    ['¿Cuánto sale la app de envíos ordenados para tiendanube?', []],
    ['Instalé Avisos Checkout y no veo el aviso', []],
    ['Ya hice todo eso y sigue sin aparecer. Mi tienda es ropaluna.com', [{ role: 'user', content: 'Instalé Avisos Checkout y no veo el aviso' }, { role: 'assistant', content: 'Fijate que esté prendido, que hayas tocado "Publicar cambios", probá en incógnito y revisá "Cuándo se muestra".' }]],
    ['Me cobraron dos veces la app Envíos Ordenados, quiero hablar con alguien', []],
    ['Hola, no me aparece el regalo en el carrito', [{ role: 'assistant', content: 'Hola Ana, soy el asistente de TechDI. Ya tenés Elegí tu Regalo instalada en tu tienda, con 14 días de prueba gratis. Si tenés alguna duda para configurarla, escribime por acá y te ayudo. Si hace falta, te paso con Joaquín.' }]],
    ['¿Qué hace Comprar con IA, cuánto sale y ya la puedo instalar?', []],
    ['No veo el botón', [{ role: 'assistant', content: 'Hola Ana, soy el asistente de TechDI. Ya tenés Comprar con IA instalada en tu tienda, con 14 días de prueba gratis. Si tenés alguna duda para configurarla, escribime por acá y te ayudo. Si hace falta, te paso con Joaquín.' }]],
    ['Comprar con IA guarda los datos de mis clientes? necesito clave de chatgpt?', []],
    ['Con Precios Programados subí todo un 10% y me equivoqué, cómo vuelvo atrás? y cuánto sale?', []],
    ['¿Qué hace Sumá al Pedido y cuánto sale? ¿Puedo ofrecer más de un producto?', []],
    ['Instalé Sumá al Pedido y no me aparece la oferta en la página del producto', []],
    ['Hola, quiero un bot de whatsapp para mi restaurante La Parra. Me pasás con alguien?', []],
  ];
  const r = await Promise.all(casos.map(([t, h]) => generateBotResponse(t, h, ctx).catch((e) => `ERROR ${e.message}`)));
  r.forEach((x, i) => console.log(`\n> ${casos[i][0]}\n${x}`));
}
process.exit(0);
