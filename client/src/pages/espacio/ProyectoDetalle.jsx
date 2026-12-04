import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useEspacio } from './EspacioContext';
import ProyectoEditor from './ProyectoEditor';
import Tablero from './Tablero';
import ConsumoIa from './ConsumoIa';
import { ESTADOS_PROY } from './Proyectos';
import { aMs, hace, colorProyecto, describirCambio } from '../../lib/org';
import s from './Espacio.module.css';

// Ficha de un proyecto: accesos, contactos, sus tareas (tablero filtrado),
// tickets abiertos del bot y todo lo que cambió.
export default function ProyectoDetalle() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { proyectos, tickets, equipo, cargando, pedir, tareas, consumo } = useEspacio();
  const [editando, setEditando] = useState(false);
  const [actividad, setActividad] = useState([]);
  const p = proyectos.find((x) => x.id === id);

  useEffect(() => {
    pedir(`/api/org/actividad?proyectoId=${encodeURIComponent(id)}`).then((d) => setActividad(d.actividad ?? [])).catch(() => {});
  }, [id, pedir, p?.updatedAt, tareas]);

  if (!p) return <div className={s.pagina}>{cargando ? null : <p className={s.mute}>No encontré ese proyecto. <Link to="/proyectos">Volver</Link></p>}</div>;

  const abiertos = tickets.filter((k) => k.proyectoId === id && !['resuelto', 'cerrado'].includes(k.estado));
  return (
    <div className={s.pagina}>
      <button className={s.btnTexto} onClick={() => navigate('/proyectos')}>← Proyectos</button>
      <header className={s.detHead} style={{ '--c': colorProyecto(p) }}>
        <span className={s.detInicial}>{p.nombre.trim().charAt(0).toUpperCase()}</span>
        <div className={s.flex1}>
          <h1 className={s.h1}>{p.nombre}</h1>
          <p className={s.mute}>{p.empresa} · {ESTADOS_PROY[p.estado] ?? p.estado}</p>
        </div>
        <button className={s.btnSec} onClick={() => setEditando(true)}>Editar</button>
      </header>

      {p.descripcion && <p className={s.detDesc}>{p.descripcion}</p>}

      {consumo[p.id] && <ConsumoIa c={consumo[p.id]} />}

      <div className={s.detGrid}>
        <section className={s.caja}>
          <h3 className={s.cajaTit}>Accesos</h3>
          {(p.links ?? []).length ? (
            <div className={s.accesos}>
              {p.links.map((l, i) => (
                <a key={i} href={l.url} target="_blank" rel="noopener noreferrer" className={s.acceso}>
                  <strong>{l.label}</strong><span>{l.url.replace(/^https?:\/\//, '')}</span>
                </a>
              ))}
            </div>
          ) : <p className={s.mute}>Sin links. <button className={s.btnTexto} onClick={() => setEditando(true)}>Agregar</button></p>}
        </section>
        <section className={s.caja}>
          <h3 className={s.cajaTit}>Contactos</h3>
          {(p.contactos ?? []).length ? (
            <ul className={s.contactos}>
              {p.contactos.map((c, i) => <li key={i}><strong>{c.nombre || '—'}</strong><span>{[c.telefono, c.email].filter(Boolean).join(' · ')}</span></li>)}
            </ul>
          ) : <p className={s.mute}>Sin contactos cargados.</p>}
        </section>
        <section className={s.caja}>
          <h3 className={s.cajaTit}>Tickets del bot abiertos ({abiertos.length})</h3>
          {abiertos.length ? (
            <ul className={s.contactos}>
              {abiertos.slice(0, 6).map((k) => <li key={k.id}><strong>{k.titulo}</strong><span>{k.prioridad} · {k.estado.replace('_', ' ')}</span></li>)}
            </ul>
          ) : <p className={s.mute}>Nada abierto.</p>}
          <button className={s.btnTexto} onClick={() => navigate('/tickets')}>Ver tickets ↗</button>
        </section>
      </div>

      <h2 className={s.h2}>Tareas</h2>
      <Tablero proyectoId={id} compacto />

      <h2 className={s.h2}>Historial</h2>
      <ol className={s.feed}>
        {actividad.slice(0, 40).map((a) => (
          <li key={a.id}>
            <span className={s.mute}>{hace(aMs(a.at))}</span>
            <p><strong>{a.quien?.name}</strong> {a.accion} {a.tipo === 'tarea' ? 'la tarea' : 'el proyecto'} <em>{a.titulo}</em></p>
            {a.texto && <p className={s.histTexto}>{a.texto}</p>}
            {a.cambios?.map((c, i) => <p key={i} className={s.histCambio}>{a.tipo === 'tarea' ? describirCambio(c, { equipo, proyectos }) : `${c.campo}${c.antes != null || c.despues != null ? `: ${c.antes ?? '—'} → ${c.despues ?? '—'}` : ' actualizado'}`}</p>)}
          </li>
        ))}
        {!actividad.length && <p className={s.mute}>Todavía no hay cambios registrados.</p>}
      </ol>

      {editando && <ProyectoEditor proyecto={p} onClose={() => setEditando(false)} onGuardado={() => setEditando(false)} />}
    </div>
  );
}
