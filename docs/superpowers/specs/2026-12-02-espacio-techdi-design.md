# Espacio TechDI: proyectos + organización (2026-12-02)

## Por qué
Los pedidos llegan de Sofi y Agus por un grupo de WhatsApp y Joaquín los va haciendo. Se repasan los domingos (bajada de línea) y se suma un día más de reunión. Hacía falta sacar eso del chat y del menú del bot, a un ecosistema propio como en PMC/Selvaggio, con cada cambio guardado.

## Qué es
- **Inicio (/hub)** para admin y atención al cliente, con estas áreas: Proyectos, Organización, Bot de WhatsApp, Usuarios y accesos (solo admin). Los operadores siguen entrando directo al bot.
- **Proyectos (/proyectos)**: tarjetas por cliente con color, estado, accesos (links; el primero es el botón principal) y cuántas tareas, urgentes, vencidas y tickets abiertos tiene. La ficha muestra accesos, contactos de WhatsApp (los usa el bot para los tickets), tickets abiertos, el tablero filtrado y el historial. Reusa `bot-techdi_projects` y le suma `links` y `color`.
- **Tablero (/organizacion)**: columnas Pendiente / En curso / Para revisar / Hecha. Las tarjetas se arrastran. Filtros por persona ("Mis tareas", "Sin asignar"), por proyecto y por texto. Se puede anotar algo rápido con Enter. Cada tarea tiene responsable, pedido por, proyecto, prioridad, vence, detalle, comentarios e historial.
- **Reuniones**: se abre una por fecha. Repaso automático desde la reunión anterior: hechas, pedidos nuevos, para revisar, vencidas y abiertas por persona (el estado se cambia ahí mismo). Notas de la bajada de línea con autoguardado. Tareas que salen de la reunión (quedan con `reunionId`). Se puede cerrar y reabrir.
- **Actividad**: feed por día de todo lo que cambió.

## Decisiones
- Nada se borra: las tareas se archivan. Cada alta, cambio de campo, comentario y apertura/cierre de reunión queda en `bot-techdi_actividad` (quién, qué y cuándo, con el antes → después).
- Colecciones nuevas: `bot-techdi_tareas`, `bot-techdi_reuniones`, `bot-techdi_actividad`. Queries de un solo `where`, sin índices compuestos.
- Los datos se refrescan cada 20 s y al volver a la pestaña, sin listeners de Firestore en el cliente.
- API `/api/org/*` restringida a admin y atención al cliente. La lógica pura vive en `org.logic.js` (con tests).
- Tickets sigue en el bot (menú "Soporte"): los abre el bot desde WhatsApp.

## Pendiente / para después
- Cargar los proyectos reales con sus links (hoy solo existe "Selvaggio Ecosistema").
- Avisos por WhatsApp o mail cuando te asignan una tarea (no está hecho).
