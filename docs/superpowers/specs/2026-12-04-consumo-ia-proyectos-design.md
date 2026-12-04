# Consumo de IA por proyecto (Espacio TechDI) — diseño

Aprobado por el usuario el 2026-12-04.

## Por qué
Ver de un vistazo si el gasto de IA (Claude) de algún bot se dispara. **No es para cobrar.**
El número principal: cuánto va gastando cada proyecto en el mes actual.

## Objetivos
- Ficha del proyecto: caja "Consumo de IA" con gasto del mes en curso, proyección al cierre,
  gasto de hoy vs promedio diario, aviso si se disparó, y barras de los últimos 30 días.
- Lista de Proyectos: chip con el gasto del mes; rojo si hoy se disparó.

## Fuera de alcance
Meta/WhatsApp (más adelante, estimado), alertas por WhatsApp, cobro a clientes, conversión a pesos.

## Enfoque
Elegido: leer el costo que cada bot ya registra en `bot-<id>_usage_logs` (todos los bots comparten
el Firestore de TechDI). Descartados: datos reales de Meta (lag de horas + centralizar claves de
clientes) y mostrar el consumo en el panel de cada bot (habría que entrar a 9 paneles).

## Decisiones
- Proyecto ↔ bot: campo nuevo `botId` en `bot-techdi_projects` (ej. `altorancho` →
  `bot-altorancho_usage_logs`), editable en el editor de proyectos con un selector de los bots
  detectados (colecciones `bot-*_usage_logs`). Los proyectos existentes se vinculan a mano.
- "Disparado": gasto de hoy > 2× el promedio diario de los 14 días anteriores **y** > US$0,50.
- Días y mes en hora de Argentina (UTC-3).
- Proyección: gasto del mes / días transcurridos (fracción incluida) × días del mes.
- Cálculo con consultas de agregación de Firestore (`sum('costUSD')` por rango de fechas), nunca
  leyendo los documentos: 1 consulta por día (30) + mes; caché en memoria de 5 min por bot.
- Monto en US$, como lo cobra Anthropic.
- Alto Rancho no figura como proyecto: se crea (bot `altorancho`).

## Lo que queda al implementador
Estilos de la caja y del chip siguiendo `Espacio.module.css`; forma exacta del endpoint.
