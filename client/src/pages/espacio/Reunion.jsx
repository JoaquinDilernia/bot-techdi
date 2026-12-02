import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useEspacio } from './EspacioContext';
import { Avatar, ProyectoChip, EstadoChip } from './ui';
import { ESTADOS, fechaCorta, vencimiento } from '../../lib/org';
import s from './Espacio.module.css';

// Una reunión: a la izquierda el repaso (armado solo), a la derecha las notas de
// la bajada de línea (se guardan mientras se escribe) y las tareas que salen.
export default function Reunion() {
  const { id } = useParams();
  const { pedir, equipo, proyectos, tareas, crearTarea, editarTarea } = useEspacio();
  const [, setParams] = useSearchParams();
  const [datos, setDatos] = useState(null);
  const [notas, setNotas] = useState('');
  const [guardado, setGuardado] = useState('');
  const [nueva, setNueva] = useState({ titulo: '', responsableId: '', proyectoId: '' });
  const timer = useRef(null);

  const cargar = useCallback(async () => {
    const d = await pedir(`/api/org/reuniones/${id}/repaso`);
    setDatos(d);
    return d;
  }, [id, pedir]);
  useEffect(() => { cargar().then((d) => setNotas(d.reunion.notas ?? '')).catch(() => setDatos(false)); }, [cargar]);
  // El repaso se rehace cuando cambia alguna tarea (también las que mueven los demás).
  useEffect(() => { if (datos) cargar().catch(() => {}); }, [tareas]); // eslint-disable-line react-hooks/exhaustive-deps

  function escribir(v) {
    setNotas(v);
    setGuardado('Guardando…');
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try { await pedir(`/api/org/reuniones/${id}`, { method: 'PATCH', body: { notas: v } }); setGuardado('Guardado'); } catch { setGuardado('No se pudo guardar'); }
    }, 800);
  }
  useEffect(() => () => clearTimeout(timer.current), []);

  async function cerrar(estado) {
    await pedir(`/api/org/reuniones/${id}`, { method: 'PATCH', body: { estado, notas } });
    cargar();
  }

  async function agregar(e) {
    e.preventDefault();
    if (!nueva.titulo.trim()) return;
    await crearTarea({ titulo: nueva.titulo, responsableId: nueva.responsableId || null, proyectoId: nueva.proyectoId || null, reunionId: id });
    setNueva((n) => ({ ...n, titulo: '' }));
  }

  if (datos === false) return <div className={s.pagina}><p className={s.mute}>No encontré esa reunión. <Link to="/organizacion/reuniones">Volver</Link></p></div>;
  if (!datos) return <div className={s.pagina}><div className={s.tarjetaSk} /></div>;

  const { reunion, anterior } = datos;
  const persona = (pid) => equipo.find((p) => p.id === pid);
  const abrir = (tid) => setParams((p) => { const n = new URLSearchParams(p); n.set('tarea', tid); return n; });
  const salieron = tareas.filter((t) => t.reunionId === id);
  const responsables = [...equipo.map((p) => p.id), 'sin'].filter((k) => datos.porResponsable[k]?.length);

  const Fila = ({ t }) => (
    <li className={s.repasoFila} onClick={() => abrir(t.id)}>
      <span className={s.flex1}>
        <strong>{t.titulo}</strong>
        <span className={s.repasoMeta}>
          <ProyectoChip proyecto={proyectos.find((p) => p.id === t.proyectoId)} />
          {t.vence && <span className={`${s.vence} ${s[`vence_${vencimiento(t)}`] ?? ''}`}>{fechaCorta(t.vence)}</span>}
          {t.prioridad === 'urgente' && <span className={`${s.prio} ${s.prio_urgente}`}>Urgente</span>}
        </span>
      </span>
      <select value={t.estado} onClick={(e) => e.stopPropagation()} onChange={(e) => editarTarea(t.id, { estado: e.target.value }).catch(() => {})} className={s.selectMini}>
        {ESTADOS.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}
      </select>
    </li>
  );

  return (
    <div className={s.pagina}>
      <Link to="/organizacion/reuniones" className={s.btnTexto}>← Reuniones</Link>
      <div className={s.pagHead}>
        <div>
          <h1 className={s.h1}>{reunion.titulo} · {fechaCorta(reunion.fecha)}</h1>
          <p className={s.mute}>{anterior ? `Repaso desde la reunión del ${fechaCorta(anterior.fecha)}` : 'Primera reunión: repaso de todo lo abierto'} · {datos.totalAbiertas} tareas abiertas</p>
        </div>
        {reunion.estado === 'cerrada'
          ? <button className={s.btnSec} onClick={() => cerrar('abierta')}>Reabrir</button>
          : <button className={s.btnPri} onClick={() => cerrar('cerrada')}>Cerrar reunión</button>}
      </div>

      <div className={s.kpis}>
        <div className={s.kpi} style={{ '--c': '#16a34a' }}><b>{datos.hechas.length}</b><span>hechas desde la anterior</span></div>
        <div className={s.kpi} style={{ '--c': '#2563eb' }}><b>{datos.nuevas.length}</b><span>pedidos nuevos</span></div>
        <div className={s.kpi} style={{ '--c': '#d97706' }}><b>{datos.enRevision.length}</b><span>para revisar</span></div>
        <div className={s.kpi} style={{ '--c': '#dc2626' }}><b>{datos.vencidas.length}</b><span>vencidas</span></div>
      </div>

      <div className={s.reunionGrid}>
        <div className={s.repaso}>
          {datos.vencidas.length > 0 && (
            <section className={`${s.caja} ${s.cajaRoja}`}>
              <h3 className={s.cajaTit}>Vencidas</h3>
              <ul className={s.repasoLista}>{datos.vencidas.map((t) => <Fila key={t.id} t={t} />)}</ul>
            </section>
          )}
          {datos.enRevision.length > 0 && (
            <section className={s.caja}>
              <h3 className={s.cajaTit}>Para revisar juntos</h3>
              <ul className={s.repasoLista}>{datos.enRevision.map((t) => <Fila key={t.id} t={t} />)}</ul>
            </section>
          )}
          {responsables.map((k) => (
            <section key={k} className={s.caja}>
              <h3 className={s.cajaTitPersona}><Avatar persona={persona(k)} size={26} />{persona(k)?.name ?? 'Sin asignar'} <span className={s.mute}>· {datos.porResponsable[k].length}</span></h3>
              <ul className={s.repasoLista}>{datos.porResponsable[k].map((t) => <Fila key={t.id} t={t} />)}</ul>
            </section>
          ))}
          {datos.hechas.length > 0 && (
            <section className={s.caja}>
              <h3 className={s.cajaTit}>Se hicieron ✓</h3>
              <ul className={s.hechasLista}>
                {datos.hechas.map((t) => <li key={t.id} onClick={() => abrir(t.id)}><EstadoChip estado="hecha" /> {t.titulo} <Avatar persona={persona(t.responsableId)} size={20} /></li>)}
              </ul>
            </section>
          )}
        </div>

        <div className={s.notasCol}>
          <section className={s.caja}>
            <h3 className={s.cajaTit}>Bajada de línea <span className={s.mute}>{guardado}</span></h3>
            <textarea className={s.notas} value={notas} onChange={(e) => escribir(e.target.value)} placeholder="Decisiones, prioridades de la semana, quién se encarga de qué…" />
          </section>
          <section className={s.caja}>
            <h3 className={s.cajaTit}>Tareas que salen de esta reunión</h3>
            <form className={s.salenForm} onSubmit={agregar}>
              <input value={nueva.titulo} onChange={(e) => setNueva({ ...nueva, titulo: e.target.value })} placeholder="Nueva tarea…" />
              <select value={nueva.responsableId} onChange={(e) => setNueva({ ...nueva, responsableId: e.target.value })}>
                <option value="">¿Quién?</option>
                {equipo.map((p) => <option key={p.id} value={p.id}>{p.name.split(' ')[0]}</option>)}
              </select>
              <select value={nueva.proyectoId} onChange={(e) => setNueva({ ...nueva, proyectoId: e.target.value })}>
                <option value="">Proyecto</option>
                {proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select>
              <button className={s.btnPri} disabled={!nueva.titulo.trim()}>Agregar</button>
            </form>
            <ul className={s.repasoLista}>
              {salieron.map((t) => (
                <li key={t.id} className={s.repasoFila} onClick={() => abrir(t.id)}>
                  <span className={s.flex1}><strong>{t.titulo}</strong></span>
                  <EstadoChip estado={t.estado} />
                  <Avatar persona={persona(t.responsableId)} size={22} />
                </li>
              ))}
              {!salieron.length && <p className={s.mute}>Lo que anoten acá va directo al tablero.</p>}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
