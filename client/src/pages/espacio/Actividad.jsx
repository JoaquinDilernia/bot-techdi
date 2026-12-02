import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useEspacio } from './EspacioContext';
import { Avatar } from './ui';
import { aMs, describirCambio } from '../../lib/org';
import s from './Espacio.module.css';

const QUE = { tarea: 'la tarea', proyecto: 'el proyecto', reunion: 'la reunión' };

// Todo lo que cambió en el espacio, del más nuevo al más viejo, agrupado por día.
export default function Actividad() {
  const { pedir, equipo, proyectos, tareas } = useEspacio();
  const [, setParams] = useSearchParams();
  const [items, setItems] = useState(null);

  useEffect(() => { pedir('/api/org/actividad').then((d) => setItems(d.actividad ?? [])).catch(() => setItems([])); }, [pedir, tareas]);

  const dias = useMemo(() => {
    const out = [];
    for (const a of items ?? []) {
      const d = new Date(aMs(a.at));
      const clave = d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
      if (out.at(-1)?.clave !== clave) out.push({ clave, items: [] });
      out.at(-1).items.push(a);
    }
    return out;
  }, [items]);

  const abrir = (a) => {
    if (a.tipo === 'tarea' && tareas.some((t) => t.id === a.refId)) setParams((p) => { const n = new URLSearchParams(p); n.set('tarea', a.refId); return n; });
  };

  return (
    <div className={s.pagina}>
      <div className={s.pagHead}>
        <div>
          <h1 className={s.h1}>Actividad</h1>
          <p className={s.mute}>Cada cambio queda guardado: quién, qué y cuándo.</p>
        </div>
      </div>
      {dias.map((d) => (
        <section key={d.clave} className={s.dia}>
          <h3 className={s.diaTit}>{d.clave}</h3>
          <ol className={s.feed}>
            {d.items.map((a) => (
              <li key={a.id} className={s.feedItem} onClick={() => abrir(a)}>
                <Avatar persona={a.quien?.id ? a.quien : null} size={28} />
                <div className={s.flex1}>
                  <p><strong>{a.quien?.name}</strong> {a.accion} {QUE[a.tipo] ?? ''} <em>{a.titulo}</em> <span className={s.mute}>· {new Date(aMs(a.at)).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}</span></p>
                  {a.texto && <p className={s.histTexto}>{a.texto}</p>}
                  {a.tipo === 'tarea' && a.cambios?.map((c, i) => <p key={i} className={s.histCambio}>{describirCambio(c, { equipo, proyectos })}</p>)}
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}
      {items && !items.length && <p className={s.mute}>Todavía no hay movimientos.</p>}
    </div>
  );
}
