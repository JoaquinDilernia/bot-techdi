const TZ = 'America/Argentina/Buenos_Aires';
const DIAS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const CORTO = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const aMin = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + (m || 0); };

// Horario por día (0=dom … 6=sáb) → [abre, cierra] en minutos, o null si no atiende.
// Usa el horario de Config (businessHours.schedule) si está activado; si no, el
// de siempre (businessHoursStart/End/Days, por defecto lun a vie de 9 a 18).
export function horarioSemanal(botConfig = {}) {
  const bh = botConfig.businessHours;
  if (bh?.enabled && bh.schedule) {
    return DIAS.map((d) => {
      const s = bh.schedule[d];
      return s?.active && s.open && s.close ? [aMin(s.open), aMin(s.close)] : null;
    });
  }
  const startH = botConfig.businessHoursStart ?? 9;
  const endH = botConfig.businessHoursEnd ?? 18;
  const days = botConfig.businessDays ?? [1, 2, 3, 4, 5];
  return DIAS.map((_, i) => (days.includes(i) ? [startH * 60, endH * 60] : null));
}

// true si `date` cae dentro del horario de atención, evaluado en hora Argentina.
export function isWithinBusinessHoursAt(date, botConfig = {}) {
  const now = new Date(date.toLocaleString('en-US', { timeZone: TZ }));
  const rango = horarioSemanal(botConfig)[now.getDay()];
  const timeMin = now.getHours() * 60 + now.getMinutes();
  return !!rango && timeMin >= rango[0] && timeMin < rango[1];
}

const hora = (min) => (min % 60 ? `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}` : `${min / 60}`);

// "lun a vie de 9 a 18 hs y sáb de 10 a 14 hs", para los mensajes al cliente.
export function textoHorario(botConfig = {}) {
  const sem = horarioSemanal(botConfig);
  const orden = [1, 2, 3, 4, 5, 6, 0];
  const grupos = [];
  for (const d of orden) {
    const r = sem[d];
    if (!r) continue;
    const ult = grupos.at(-1);
    if (ult && ult.r[0] === r[0] && ult.r[1] === r[1] && orden.indexOf(d) === orden.indexOf(ult.hasta) + 1) ult.hasta = d;
    else grupos.push({ desde: d, hasta: d, r });
  }
  if (!grupos.length) return 'nuestro horario de atención';
  const partes = grupos.map((g) => `${g.desde === g.hasta ? CORTO[g.desde] : `${CORTO[g.desde]} a ${CORTO[g.hasta]}`} de ${hora(g.r[0])} a ${hora(g.r[1])} hs`);
  return partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}` : partes[0];
}
