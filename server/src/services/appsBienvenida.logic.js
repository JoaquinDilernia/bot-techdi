// Bienvenida por WhatsApp a quien se registra en una app de TechDI para Tiendanube.
export const PLANTILLA = {
  name: 'bienvenida_app_tiendanube', displayName: 'Bienvenida app de Tiendanube', language: 'es_AR', category: 'UTILITY',
  params: ['nombre', 'app'], examples: ['Ana', 'Envíos Ordenados'],
  bodyText: 'Hola {{1}}, soy el asistente de TechDI. Ya tenés {{2}} instalada en tu tienda, con 14 días de prueba gratis. Si tenés alguna duda para configurarla, escribime por acá y te ayudo. Si hace falta, te paso con Joaquín.',
};
export const APPS = { avisos: 'Avisos Checkout', envios: 'Envíos Ordenados', regalo: 'Elegí tu Regalo', comprar: 'Comprar con IA', precios: 'Precios Programados', suma: 'Sumá al Pedido' };

export const textoDe = (params) => PLANTILLA.bodyText.replace(/\{\{(\d)\}\}/g, (_, n) => params[n - 1]);

/** Devuelve los datos listos para mandar, o null si algo no sirve. `normalizar` es toWaContactId. */
export function revisarPedido(x, normalizar) {
  if (!Object.hasOwn(APPS, x?.app ?? '') || !/^\d{1,15}$/.test(String(x?.tienda ?? ''))) return null;
  const contactId = normalizar(x.telefono);
  if (!contactId || contactId.length < 10 || contactId.length > 15) return null;
  const nombre = String(x.nombre ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!nombre) return null;
  return { id: `${x.app}_${x.tienda}`, contactId, nombre, params: [nombre.split(' ')[0], APPS[x.app]] };
}
