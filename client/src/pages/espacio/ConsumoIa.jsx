import s from './Espacio.module.css';

export const usd = (n) => 'US$ ' + (n ?? 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Gasto de IA (Claude) del bot del proyecto: el mes en curso, a cuánto
// llegaría al cierre, hoy contra el promedio y los últimos 30 días.
// No es para cobrar: es para ver de un vistazo si algo se disparó.
export default function ConsumoIa({ c }) {
  const max = Math.max(...c.dias.map((d) => d.usd), 0.01);
  return (
    <section className={`${s.caja} ${s.consumo} ${c.disparado ? s.cajaRoja : ''}`}>
      <h3 className={s.cajaTit}>Consumo de IA <span className={s.mute}>aprox., se actualiza cada 5 min</span></h3>
      <div className={s.consumoNums}>
        <div><b>{usd(c.mes)}</b><span>en el mes</span></div>
        <div><b>{usd(c.proyeccion)}</b><span>proyección al cierre</span></div>
        <div><b>{usd(c.hoy)}</b><span>hoy · promedio {usd(c.promedio14)}/día</span></div>
      </div>
      {c.disparado && <p className={s.consumoAviso}>⚠ Hoy va más del doble de lo normal. Conviene mirar qué está pasando con el bot.</p>}
      <div className={s.barras} aria-label="Gasto por día, últimos 30 días">
        {c.dias.map((d, i) => {
          const hoy = i === c.dias.length - 1;
          return (
            <div key={d.dia} title={`${d.dia.split('-').reverse().slice(0, 2).join('/')}: ${usd(d.usd)}`}
              className={`${s.barra} ${hoy ? s.barraHoy : ''} ${hoy && c.disparado ? s.barraRoja : ''}`}
              style={{ height: `${Math.max(2, (d.usd / max) * 100)}%` }} />
          );
        })}
      </div>
    </section>
  );
}
