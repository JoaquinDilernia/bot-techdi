import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useEspacio } from './EspacioContext';
import { Avatar, ProyectoChip } from './ui';
import { ESTADOS, columnas, filtrarTareas, vencimiento, fechaCorta, hoyISO } from '../../lib/org';
import s from './Espacio.module.css';

// Tablero del equipo: una columna por estado. Las tarjetas se arrastran entre
// columnas (en el celular, se cambia el estado desde la tarea).
export default function Tablero({ proyectoId = null, compacto = false }) {
  const { agent } = useAuth();
  const { tareas, equipo, proyectos, cargando, crearTarea, editarTarea } = useEspacio();
  const [, setParams] = useSearchParams();
  const [persona, setPersona] = useState('');
  const [proyecto, setProyecto] = useState('');
  const [texto, setTexto] = useState('');
  const [arrastrando, setArrastrando] = useState(null);
  const [sobre, setSobre] = useState(null);
  const [rapida, setRapida] = useState('');

  const visibles = useMemo(() => {
    const base = proyectoId ? tareas.filter((t) => t.proyectoId === proyectoId) : tareas;
    return filtrarTareas(base, { persona, proyecto: proyectoId ? '' : proyecto, texto });
  }, [tareas, proyectoId, persona, proyecto, texto]);
  const cols = useMemo(() => columnas(visibles), [visibles]);
  const hoy = hoyISO();

  const abrir = (id) => setParams((p) => { const n = new URLSearchParams(p); n.set('tarea', id); return n; });
  const nueva = (estado = 'pendiente') => setParams((p) => {
    const n = new URLSearchParams(p);
    n.set('tarea', 'nueva'); n.set('estado', estado);
    if (proyectoId) n.set('proyecto', proyectoId);
    return n;
  });

  async function agregarRapida(e) {
    e.preventDefault();
    if (!rapida.trim()) return;
    const yo = equipo.find((p) => p.id === agent?.id);
    await crearTarea({ titulo: rapida, proyectoId: proyectoId ?? (proyecto && proyecto !== 'sin' ? proyecto : null), responsableId: persona && persona !== 'sin' ? persona : null, pedidoPorId: yo?.id ?? null });
    setRapida('');
  }

  function soltar(estado) {
    const t = tareas.find((x) => x.id === arrastrando);
    setArrastrando(null); setSobre(null);
    if (t && t.estado !== estado) editarTarea(t.id, { estado }).catch(() => {});
  }

  const persona_ = (id) => equipo.find((p) => p.id === id);
  const proyecto_ = (id) => proyectos.find((p) => p.id === id);
  const yo = equipo.find((p) => p.id === agent?.id);

  return (
    <div className={compacto ? s.tableroCompacto : s.pagina}>
      {!compacto && (
        <div className={s.pagHead}>
          <div>
            <h1 className={s.h1}>Tablero del equipo</h1>
            <p className={s.mute}>{visibles.filter((t) => t.estado !== 'hecha').length} pendientes · arrastrá las tarjetas para cambiarlas de estado</p>
          </div>
          <button className={s.btnPri} onClick={() => nueva()}>+ Nueva tarea</button>
        </div>
      )}

      <div className={s.filtros}>
        <div className={s.personas}>
          <button className={`${s.persona} ${persona === '' ? s.personaOn : ''}`} onClick={() => setPersona('')}>Todos</button>
          {yo && <button className={`${s.persona} ${persona === yo.id ? s.personaOn : ''}`} onClick={() => setPersona(yo.id)}>Mis tareas</button>}
          {equipo.filter((p) => p.id !== yo?.id).map((p) => (
            <button key={p.id} className={`${s.persona} ${persona === p.id ? s.personaOn : ''}`} onClick={() => setPersona(p.id)}>
              <Avatar persona={p} size={20} />{p.name.split(' ')[0]}
            </button>
          ))}
          <button className={`${s.persona} ${persona === 'sin' ? s.personaOn : ''}`} onClick={() => setPersona('sin')}>Sin asignar</button>
        </div>
        {!proyectoId && (
          <select className={s.select} value={proyecto} onChange={(e) => setProyecto(e.target.value)}>
            <option value="">Todos los proyectos</option>
            <option value="sin">Interno / sin proyecto</option>
            {proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        )}
        <input className={s.buscar} placeholder="Buscar…" value={texto} onChange={(e) => setTexto(e.target.value)} />
      </div>

      <div className={s.kanban}>
        {ESTADOS.map((e) => (
          <section
            key={e.id}
            className={`${s.columna} ${sobre === e.id ? s.columnaSobre : ''}`}
            style={{ '--c': e.color }}
            onDragOver={(ev) => { ev.preventDefault(); setSobre(e.id); }}
            onDragLeave={() => setSobre((x) => (x === e.id ? null : x))}
            onDrop={() => soltar(e.id)}
          >
            <header className={s.colHead}>
              <span className={s.colPunto} />
              <h2>{e.label}</h2>
              <span className={s.colCuenta}>{cols[e.id].length}</span>
              <button className={s.colMas} onClick={() => nueva(e.id)} title={`Nueva tarea en ${e.label}`}>+</button>
            </header>

            {e.id === 'pendiente' && (
              <form onSubmit={agregarRapida} className={s.rapida}>
                <input value={rapida} onChange={(ev) => setRapida(ev.target.value)} placeholder="+ Anotar algo rápido y Enter" />
              </form>
            )}

            <div className={s.colCuerpo}>
              {cargando && !tareas.length && [1, 2].map((i) => <div key={i} className={s.tarjetaSk} />)}
              {cols[e.id].slice(0, e.id === 'hecha' ? 25 : undefined).map((t) => {
                const v = vencimiento(t, hoy);
                const proy = proyecto_(t.proyectoId);
                return (
                  <article
                    key={t.id}
                    className={`${s.tarjeta} ${arrastrando === t.id ? s.tarjetaArrastrada : ''} ${t.estado === 'hecha' ? s.tarjetaHecha : ''}`}
                    style={{ '--p': proy?.color || 'transparent' }}
                    draggable
                    onDragStart={() => setArrastrando(t.id)}
                    onDragEnd={() => { setArrastrando(null); setSobre(null); }}
                    onClick={() => abrir(t.id)}
                  >
                    {t.prioridad !== 'normal' && <span className={`${s.prio} ${s[`prio_${t.prioridad}`]}`}>{t.prioridad === 'urgente' ? 'Urgente' : 'Alta'}</span>}
                    <h3>{t.titulo}</h3>
                    <footer>
                      {!proyectoId && <ProyectoChip proyecto={proy} />}
                      {t.vence && <span className={`${s.vence} ${v ? s[`vence_${v}`] : ''}`}>{v === 'vencida' ? 'Venció ' : v === 'hoy' ? 'Hoy · ' : ''}{fechaCorta(t.vence)}</span>}
                      <span className={s.flex1} />
                      <Avatar persona={persona_(t.responsableId)} size={24} />
                    </footer>
                  </article>
                );
              })}
              {e.id === 'hecha' && cols.hecha.length > 25 && <p className={s.colVacia}>+ {cols.hecha.length - 25} terminadas antes (están en Actividad)</p>}
              {!cargando && !cols[e.id].length && <p className={s.colVacia}>{e.id === 'hecha' ? 'Lo terminado aparece acá' : 'Nada por acá'}</p>}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
