# Consumo de IA por proyecto — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mostrar en el Espacio TechDI cuánto va gastando cada bot en IA en el mes, y marcar en rojo el día que se dispara.

**Architecture:** El server de TechDI suma `costUSD` de `bot-<botId>_usage_logs` (mismo Firestore) con consultas de agregación por día, arma un resumen por proyecto con una función pura y lo cachea 5 min. El cliente lo pide una vez y lo muestra en la ficha (caja) y en la lista (chip).

**Tech Stack:** Express + firebase-admin (Firestore `AggregateField.sum`), `node --test`; React + CSS modules.

**Spec:** `docs/superpowers/specs/2026-12-04-consumo-ia-proyectos-design.md`

## Global Constraints
- Días y mes en hora Argentina (UTC-3, sin horario de verano).
- Disparado: `hoy > 2 × promedio de los 14 días anteriores` **y** `hoy > 0.5` US$.
- Proyección: `mes / díasTranscurridos(con fracción) × díasDelMes`.
- Nunca leer documentos de usage_logs: solo agregaciones. Caché 5 min por bot.
- Montos en US$.

## Review Focus
- Proyecto sin `botId` o bot sin logs → la caja/chip no aparece; nunca rompe la página.
- Bot sin historia (promedio 0) → no se marca disparado salvo que hoy > 0,50 y > 0 (2×0=0): con promedio 0 y hoy > 0,50 SÍ se marca. Test lo fija.
- Primer día del mes a la madrugada (días transcurridos ≈ 0) → proyección no explota (mínimo 1 h de mes transcurrido).
- Fallo de Firestore en un bot → ese bot sale sin datos, los demás sí.
- Ruta `/consumo-ia` declarada antes de `/:id`.

---

### Task 1: Lógica pura del resumen

**Files:**
- Create: `server/src/services/consumoIa.logic.js`
- Test: `server/src/services/consumoIa.logic.test.js`

**Interfaces:**
- Produces: `rangosDias(now: Date, n: number) → [{ dia: 'YYYY-MM-DD', desde: Date, hasta: Date }]` (n días terminando hoy, ART, orden ascendente); `inicioMesAR(now) → Date`; `resumirConsumo({ now, mes: number, dias: [{dia, usd}] }) → { mes, hoy, promedio14, proyeccion, disparado, dias }` (dias = los 30 últimos incluido hoy; hoy = último).

- [ ] Tests: `rangosDias(new Date('2026-12-04T13:00:00Z'), 2)` → días `2026-12-03`, `2026-12-04`, el último desde `2026-12-04T03:00:00Z` hasta `2026-12-05T03:00:00Z`; `inicioMesAR` de esa fecha = `2026-12-01T03:00:00Z`; resumen con 14 días previos de 0.40 y hoy 0.85 → `promedio14 ≈ 0.40`, `disparado: true`; hoy 0.70 → false (no llega a 2×); promedio 0.10 y hoy 0.30 → false (< 0.50); promedio 0 y hoy 0.60 → true; proyección el 4/12 13:00 ART con mes 12.40 → `12.40 / (3 + 13/24) × 31 ≈ 108.5`; `now` = 1/12 00:10 ART → proyección finita (usa mínimo 1/24 de día).
- [ ] Run `cd server && node --test src/services/consumoIa.logic.test.js` → FAIL.
- [ ] Implementar.
- [ ] Run → PASS. Commit `feat(consumo-ia): lógica del resumen por día/mes`.

### Task 2: Servicio + ruta + campo botId

**Files:**
- Create: `server/src/services/consumoIa.service.js`
- Modify: `server/src/routes/project.routes.js` (GET `/consumo-ia` antes de `/:id`), `server/src/services/project.service.js` (`botId` en create/update: string `^[a-z0-9-]+$` o `''`)

**Interfaces:**
- Consumes: Task 1.
- Produces: `listarBots(db) → string[]` (ids de colecciones `bot-*_usage_logs`); `consumoDeBot(db, botId, now) → resumen | null` (cache 5 min; null si falla); `GET /api/projects/consumo-ia` → `{ bots: string[], porProyecto: { [projectId]: resumen } }`.

- [ ] Implementar `consumoDeBot`: 30 consultas `where createdAt >= desde < hasta` + `.aggregate({ usd: AggregateField.sum('costUSD') })` en paralelo, más una del mes (`inicioMesAR` → ahora).
- [ ] Verificar contra Firestore real con un script inline: Selvaggio y LINEA126 devuelven mes de diciembre ≈ lo medido hoy (Selvaggio ~US$1-2 al 4/12).
- [ ] `npm test` (server) → PASS. Commit `feat(consumo-ia): endpoint y botId en proyectos`.

### Task 3: UI (editor, ficha, lista)

**Files:**
- Modify: `client/src/pages/espacio/EspacioContext.jsx` (cargar `/api/projects/consumo-ia` junto con proyectos; expone `consumo`, `bots`), `ProyectoEditor.jsx` (select "Bot" con `bots` + "Sin bot"), `ProyectoDetalle.jsx` (caja "Consumo de IA": mes, proyección, hoy vs promedio, aviso, barras 30 días), `Proyectos.jsx` (chip `IA US$ X` en `proyNums`, clase roja si `disparado`), `Espacio.module.css`.

- [ ] Implementar; montos con `toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })`.
- [ ] `cd client && npm run build` sin errores; `npm test` PASS.
- [ ] Commit `feat(consumo-ia): caja en la ficha y chip en Proyectos`.

### Task 4: Datos + deploy

- [ ] Script one-off (inline, no se commitea): setear `botId` — Selvaggio `selvaggio`, TechDI `techdi`, Yoga `yoga`, Entreno `entreno`, PMC `pmcsalud`, LINEA126 `linea126`; crear proyecto "Alto Rancho" (empresa "Alto Rancho", estado activo, botId `altorancho`).
- [ ] Push (Railway auto) + armar zip del dist del cliente para subir a Hostinger.
- [ ] Verificar `GET /api/projects/consumo-ia` en producción.
