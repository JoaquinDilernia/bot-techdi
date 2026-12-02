// Pedidos de desarrollo por WhatsApp (solo el número del dueño): reglas puras.
//   "dev pmc: agregá un filtro por fecha en Marketing" → pedido nuevo (issue + Claude Code en GitHub)
//   "dev #3: el botón que sea verde"                  → corrección sobre el PR del pedido 3
//   "dev" / "dev estado"                              → pedidos abiertos
//   "aprobá #3" / "aprobá"                            → mergea el PR (y Railway despliega)
//   "descartá #3"                                     → cierra el PR sin mergear

// Repos de GitHub de cada proyecto. `base` = rama que despliega (los PR van contra esa).
export const REPOS = [
  { id: 'techdi', nombre: 'Bot TechDI', repo: 'JoaquinDilernia/bot-techdi', base: 'main', alias: ['techdi', 'tedi', 'bot techdi', 'espacio'], proyecto: 'TechDI' },
  { id: 'pmc', nombre: 'PMC Salud', repo: 'JoaquinDilernia/PMC-SALUD', base: 'modulo1-fase1', alias: ['pmc', 'pmc salud', 'pmcsalud'], proyecto: 'PMC' },
  { id: 'entreno', nombre: 'Entreno', repo: 'JoaquinDilernia/BOT-ENTRENO', base: 'main', alias: ['entreno'], proyecto: 'Entreno' },
  { id: 'linea126', nombre: 'LINEA126', repo: 'JoaquinDilernia/BOT-LINEA126', base: 'main', alias: ['linea126', 'linea 126', '126', 'linea'], proyecto: 'LINEA126' },
  { id: 'yoga', nombre: 'Bot Yoga y Patitas', repo: 'JoaquinDilernia/BOT-YOGA', base: 'main', alias: ['yoga', 'bot yoga', 'patitas'], proyecto: 'Yoga' },
  { id: 'turnos-yoga', nombre: 'Turnos Yoga', repo: 'JoaquinDilernia/YOGA', base: 'main', alias: ['turnos yoga', 'turnos', 'turnos-yoga'], proyecto: 'Yoga' },
  { id: 'selvaggio', nombre: 'Selvaggio', repo: 'JoaquinDilernia/Selvaggio', base: 'master', alias: ['selvaggio', 'selva'], proyecto: 'Selvaggio' },
  { id: 'uniformar', nombre: 'Uniform.ar', repo: 'JoaquinDilernia/uniformar', base: 'main', alias: ['uniformar', 'uniform.ar', 'uniform'], proyecto: 'Uniform' },
  { id: 'drive', nombre: 'Drive Neumáticos', repo: 'JoaquinDilernia/DRIVE-NEUMATICOS', base: 'main', alias: ['drive', 'drive neumaticos', 'neumaticos'], proyecto: 'Drive' },
  { id: 'altorancho', nombre: 'Alto Rancho', repo: 'JoaquinDilernia/bot-altorancho', base: 'main', alias: ['altorancho', 'alto rancho', 'alto'], proyecto: null },
  { id: 'base', nombre: 'Bot base', repo: 'JoaquinDilernia/bot-base', base: 'main', alias: ['base', 'bot base'], proyecto: 'TechDI' },
];

const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export function buscarRepo(nombre) {
  const n = norm(nombre);
  if (!n) return null;
  return REPOS.find((r) => r.alias.includes(n)) ?? REPOS.find((r) => r.alias.some((a) => n.startsWith(a))) ?? null;
}

const RE_NUM = /#?\s*(\d{1,5})/;

export function leerComandoDev(texto = '') {
  const t = String(texto ?? '').trim();
  if (/^dev\s*(?:estado|pedidos)?\s*[?!.]*$/i.test(t)) return { tipo: 'estado' };

  // (sin \b: después de la "á" no hay "límite de palabra" para JS)
  let m = t.match(/^aprob[aá](?:r|lo)?(?![a-z])\s*(.*)$/i);
  if (m) return { tipo: 'aprobar', n: m[1].match(RE_NUM) ? Number(m[1].match(RE_NUM)[1]) : null };
  m = t.match(/^descart[aá](?:r|lo)?(?![a-z])\s*(.*)$/i);
  if (m) return { tipo: 'descartar', n: m[1].match(RE_NUM) ? Number(m[1].match(RE_NUM)[1]) : null };

  m = t.match(/^dev\s+#\s*(\d{1,5})\s*[:\-–,]?\s+([\s\S]{3,})$/i);
  if (m) return { tipo: 'corregir', n: Number(m[1]), texto: m[2].trim() };

  m = t.match(/^dev\s+([^:\n]{2,30}?)\s*:\s*([\s\S]{3,})$/i);
  if (m) return { tipo: 'pedido', proyecto: m[1].trim(), texto: m[2].trim() };
  if (/^dev\b/i.test(t)) return { tipo: 'ayuda' };
  return null;
}

// Pedidos sin número: si hay uno solo listo para aprobar, es ese.
export function elegirPedido(n, pedidos = [], estados = ['listo']) {
  if (n != null) return pedidos.find((p) => p.n === n) ?? null;
  const candidatos = pedidos.filter((p) => estados.includes(p.estado));
  return candidatos.length === 1 ? candidatos[0] : null;
}

export function tituloIssue(texto) {
  const linea = String(texto).split('\n')[0].trim();
  return linea.length > 80 ? `${linea.slice(0, 77)}…` : linea;
}

export function cuerpoIssue({ n, texto, repo }) {
  return `Pedido #${n} hecho por WhatsApp al bot de TechDI.

## Qué hay que hacer
${texto}

## Reglas
- Trabajá en la rama \`claude/pedido-${n}\` y abrí un PR contra \`${repo.base}\`. Nunca pushees a \`${repo.base}\`.
- Seguí las convenciones del repo (leé CLAUDE.md / README si existen) y corré los tests que haya.
- Nunca subas secretos, claves ni datos reales de clientes.
- Si algo del pedido es ambiguo, tomá la opción más razonable y anotala en el PR.
`;
}

const ESTADO_TXT = { trabajando: '⏳ trabajando', listo: '✅ listo para aprobar', error: '⚠️ con error', aprobado: '🚀 aprobado', descartado: '🗑️ descartado' };

export function textoEstado(pedidos = []) {
  const abiertos = pedidos.filter((p) => !['aprobado', 'descartado'].includes(p.estado));
  if (!abiertos.length) return 'No hay pedidos de desarrollo abiertos. Para pedir uno: *dev <proyecto>: <qué hacer>*';
  return `Pedidos abiertos:\n${abiertos.map((p) => `#${p.n} ${p.repoNombre} — ${p.titulo}\n   ${ESTADO_TXT[p.estado] ?? p.estado}${p.prUrl ? ` · ${p.prUrl}` : ''}`).join('\n')}`;
}

export const TEXTO_AYUDA = `Pedidos de desarrollo:
• *dev <proyecto>: <qué hacer>* — ej: dev pmc: agregá filtro por fecha en Marketing
• *dev #N: <corrección>* — ajustes sobre un pedido
• *dev estado* — qué está en curso
• *aprobá #N* — mergea y despliega
• *descartá #N* — lo cierra sin tocar nada
Proyectos: ${REPOS.map((r) => r.id).join(', ')}`;
