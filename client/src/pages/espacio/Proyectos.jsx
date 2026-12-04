import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useEspacio } from './EspacioContext';
import ProyectoEditor from './ProyectoEditor';
import { Vacio } from './ui';
import { usd } from './ConsumoIa';
import { colorProyecto, resumenProyecto } from '../../lib/org';
import s from './Espacio.module.css';

const ESTADOS_PROY = { activo: 'Activo', desarrollo: 'En desarrollo', pausado: 'Pausado', finalizado: 'Finalizado' };

// Todos los clientes de TechDI, cada uno con sus accesos directos (panel, web…)
// y cuánto trabajo abierto tiene.
export default function Proyectos() {
  const { proyectos, tareas, tickets, cargando, consumo } = useEspacio();
  const navigate = useNavigate();
  const [editando, setEditando] = useState(null);
  const [verTodos, setVerTodos] = useState(false);

  const lista = useMemo(
    () => proyectos.filter((p) => verTodos || !['finalizado', 'archivado'].includes(p.estado)),
    [proyectos, verTodos],
  );
  const ocultos = proyectos.length - lista.length;

  return (
    <div className={s.pagina}>
      <div className={s.pagHead}>
        <div>
          <h1 className={s.h1}>Proyectos</h1>
          <p className={s.mute}>Cada cliente con sus accesos. Con admin@techdi.com.ar entrás a todos los paneles con la misma clave.</p>
        </div>
        <button className={s.btnPri} onClick={() => setEditando({})}>+ Nuevo proyecto</button>
      </div>

      {!cargando && !proyectos.length && (
        <Vacio titulo="Todavía no hay proyectos" texto="Cargá cada cliente con el link a su panel para entrar desde acá.">
          <button className={s.btnPri} onClick={() => setEditando({})}>+ Nuevo proyecto</button>
        </Vacio>
      )}

      <div className={s.proyGrid}>
        {lista.map((p) => {
          const r = resumenProyecto(p.id, tareas, tickets);
          const c = consumo[p.id];
          return (
            <article key={p.id} className={s.proyCard} style={{ '--c': colorProyecto(p) }} onClick={() => navigate(`/proyectos/${p.id}`)}>
              <div className={s.proyBanda}>
                <span className={s.proyInicial}>{p.nombre.trim().charAt(0).toUpperCase()}</span>
                <span className={s.proyEstado}>{ESTADOS_PROY[p.estado] ?? p.estado}</span>
              </div>
              <div className={s.proyCuerpo}>
                <h2>{p.nombre}</h2>
                <p className={s.mute}>{p.empresa}</p>
                <div className={s.proyNums}>
                  <span><b>{r.abiertas}</b> {r.abiertas === 1 ? 'tarea' : 'tareas'}</span>
                  {r.urgentes > 0 && <span className={s.numRojo}><b>{r.urgentes}</b> {r.urgentes === 1 ? 'urgente' : 'urgentes'}</span>}
                  {r.vencidas > 0 && <span className={s.numRojo}><b>{r.vencidas}</b> {r.vencidas === 1 ? 'vencida' : 'vencidas'}</span>}
                  {r.tickets > 0 && <span><b>{r.tickets}</b> {r.tickets === 1 ? 'ticket' : 'tickets'}</span>}
                  {c && <span className={c.disparado ? s.numRojo : undefined} title={c.disparado ? 'El gasto de IA de hoy se disparó' : 'Gasto de IA en el mes'}>IA <b>{usd(c.mes)}</b>{c.disparado ? ' ⚠' : ''}</span>}
                </div>
                {(p.links ?? []).length > 0 && (
                  <div className={s.proyLinks} onClick={(e) => e.stopPropagation()}>
                    {p.links.slice(0, 4).map((l, i) => (
                      <a key={i} href={l.url} target="_blank" rel="noopener noreferrer" className={i === 0 ? s.linkPri : s.link}>{l.label} ↗</a>
                    ))}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {ocultos > 0 && (
        <button className={s.btnTexto} onClick={() => setVerTodos((v) => !v)}>
          {verTodos ? 'Ocultar finalizados' : `Ver ${ocultos} finalizado${ocultos === 1 ? '' : 's'}`}
        </button>
      )}

      {editando && <ProyectoEditor proyecto={editando} onClose={() => setEditando(null)} onGuardado={(p) => { setEditando(null); if (!editando.id) navigate(`/proyectos/${p.id}`); }} />}
    </div>
  );
}

export { ESTADOS_PROY };
