// Consumo de IA por proyecto (Espacio TechDI): cuentas puras sobre los totales
// diarios de costUSD que guarda cada bot en bot-<id>_usage_logs.
// Spec: docs/superpowers/specs/2026-12-04-consumo-ia-proyectos-design.md

const DIA_MS = 24 * 60 * 60 * 1000;
const OFFSET_AR_MS = 3 * 60 * 60 * 1000; // Argentina: UTC-3, sin horario de verano

// "Se disparó": hoy más del doble del promedio de los 14 días anteriores y
// por encima de este piso, para que un bot chico no salte por 3 mensajes.
export const FACTOR_DISPARO = 2;
export const PISO_DISPARO_USD = 0.5;
const DIAS_PROMEDIO = 14;
const MIN_TRANSCURRIDO_DIAS = 1 / 24; // evita proyecciones infinitas al arrancar el mes

// Medianoche argentina del día de `now`, como instante UTC.
function inicioDiaAR(now) {
  const local = new Date(now.getTime() - OFFSET_AR_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) + OFFSET_AR_MS);
}

const fechaAR = (instante) => new Date(instante.getTime() - OFFSET_AR_MS).toISOString().slice(0, 10);

export function rangosDias(now, n) {
  const hoy = inicioDiaAR(now).getTime();
  return Array.from({ length: n }, (_, i) => {
    const desde = new Date(hoy - (n - 1 - i) * DIA_MS);
    return { dia: fechaAR(desde), desde, hasta: new Date(desde.getTime() + DIA_MS) };
  });
}

export function inicioMesAR(now) {
  const local = new Date(now.getTime() - OFFSET_AR_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) + OFFSET_AR_MS);
}

function diasDelMesAR(now) {
  const local = new Date(now.getTime() - OFFSET_AR_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 1, 0)).getUTCDate();
}

// dias: [{ dia, usd }] ascendente, el último es hoy.
export function resumirConsumo({ now, mes, dias }) {
  const hoy = dias.at(-1)?.usd ?? 0;
  const previos = dias.slice(0, -1).slice(-DIAS_PROMEDIO);
  const promedio14 = previos.length ? previos.reduce((s, d) => s + d.usd, 0) / previos.length : 0;
  const transcurridos = Math.max((now.getTime() - inicioMesAR(now).getTime()) / DIA_MS, MIN_TRANSCURRIDO_DIAS);
  return {
    mes,
    hoy,
    promedio14,
    proyeccion: (mes / transcurridos) * diasDelMesAR(now),
    disparado: hoy > PISO_DISPARO_USD && hoy > FACTOR_DISPARO * promedio14,
    dias: dias.slice(-30),
  };
}
