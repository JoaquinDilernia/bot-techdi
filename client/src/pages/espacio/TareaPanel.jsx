import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useEspacio } from './EspacioContext';
import { Avatar, Drawer } from './ui';
import { ESTADOS, PRIORIDADES, aMs, hace, describirCambio, fechaCorta } from '../../lib/org';
import s from './Espacio.module.css';

// Una tarea: crear (id null) o ver/editar. Cada campo se guarda al cambiarlo y
// queda en el historial con quién y cuándo.
export default function TareaPanel({ id, inicial, onClose }) {
  const { agent } = useAuth();
  const { tareas, equipo, proyectos, crearTarea, editarTarea, pedir } = useEspacio();
  const existente = id ? tareas.find((t) => t.id === id) : null;
  const [borrador, setBorrador] = useState(() => ({
    titulo: '', detalle: '', estado: inicial.estado, prioridad: 'normal',
    responsableId: null, pedidoPorId: agent?.id && !String(agent.id).startsWith('techdi:') ? agent.id : null,
    proyectoId: inicial.proyectoId, reunionId: inicial.reunionId, vence: null,
  }));
  const [actividad, setActividad] = useState([]);
  const [comentario, setComentario] = useState('');
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  const t = existente ?? borrador;
  const nueva = !id;

  const cargarActividad = useCallback(async () => {
    if (!id) return;
    try { setActividad((await pedir(`/api/org/tareas/${id}/actividad`)).actividad ?? []); } catch { /* sin historial */ }
  }, [id, pedir]);
  useEffect(() => { cargarActividad(); }, [cargarActividad, existente?.updatedAt]);

  async function cambiar(campo, valor) {
    setError('');
    if (nueva) return setBorrador((b) => ({ ...b, [campo]: valor }));
    if ((existente[campo] ?? null) === (valor ?? null)) return;
    try { await editarTarea(id, { [campo]: valor }); cargarActividad(); } catch (e) { setError(e.message); }
  }

  async function crear() {
    if (!borrador.titulo.trim()) return setError('Poné un título');
    setGuardando(true);
    try { await crearTarea(borrador); onClose(); } catch (e) { setError(e.message); } finally { setGuardando(false); }
  }

  async function comentar(e) {
    e.preventDefault();
    if (!comentario.trim()) return;
    try {
      await pedir(`/api/org/tareas/${id}/comentarios`, { method: 'POST', body: { texto: comentario } });
      setComentario('');
      cargarActividad();
    } catch (err) { setError(err.message); }
  }

  if (id && !existente) {
    return <Drawer onClose={onClose}><div className={s.drawerCuerpo}><p className={s.mute}>Esta tarea no está en el tablero (puede estar archivada).</p></div></Drawer>;
  }

  const persona = (pid) => equipo.find((p) => p.id === pid);
  return (
    <Drawer onClose={onClose}>
      <div className={s.drawerHead}>
        <span className={s.mute}>{nueva ? 'Nueva tarea' : `Creada ${hace(aMs(existente.createdAt))}${existente.creadoPor?.name ? ` por ${existente.creadoPor.name}` : ''}`}</span>
        <button className={s.cerrar} onClick={onClose} aria-label="Cerrar">✕</button>
      </div>
      <div className={s.drawerCuerpo}>
        <Texto
          className={s.tareaTitulo} placeholder="¿Qué hay que hacer?" valor={t.titulo} autoFocus={nueva}
          onGuardar={(v) => cambiar('titulo', v)} vivo={nueva}
        />

        <div className={s.estados}>
          {ESTADOS.map((e) => (
            <button key={e.id} className={`${s.estadoBtn} ${t.estado === e.id ? s.estadoBtnOn : ''}`} style={{ '--c': e.color }} onClick={() => cambiar('estado', e.id)}>
              {e.label}
            </button>
          ))}
        </div>

        <div className={s.campos}>
          <Campo label="Responsable">
            <select value={t.responsableId ?? ''} onChange={(e) => cambiar('responsableId', e.target.value || null)}>
              <option value="">Sin asignar</option>
              {equipo.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <Avatar persona={persona(t.responsableId)} size={24} />
          </Campo>
          <Campo label="Pedido por">
            <select value={t.pedidoPorId ?? ''} onChange={(e) => cambiar('pedidoPorId', e.target.value || null)}>
              <option value="">—</option>
              {equipo.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Campo>
          <Campo label="Proyecto">
            <select value={t.proyectoId ?? ''} onChange={(e) => cambiar('proyectoId', e.target.value || null)}>
              <option value="">Interno / sin proyecto</option>
              {proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          </Campo>
          <Campo label="Prioridad">
            <div className={s.segment}>
              {PRIORIDADES.map((p) => (
                <button key={p.id} className={`${s.segBtn} ${t.prioridad === p.id ? s[`seg_${p.id}`] : ''}`} onClick={() => cambiar('prioridad', p.id)}>{p.label}</button>
              ))}
            </div>
          </Campo>
          <Campo label="Vence">
            <input type="date" value={t.vence ?? ''} onChange={(e) => cambiar('vence', e.target.value || null)} />
            {t.vence && <span className={s.mute}>{fechaCorta(t.vence)}</span>}
          </Campo>
        </div>

        <label className={s.label}>Detalle</label>
        <Texto multilinea className={s.detalle} placeholder="Contexto, links, lo que pidió el cliente…" valor={t.detalle ?? ''} onGuardar={(v) => cambiar('detalle', v)} vivo={nueva} />

        {error && <p className={s.error}>{error}</p>}

        {nueva ? (
          <div className={s.acciones}>
            <button className={s.btnPri} onClick={crear} disabled={guardando}>{guardando ? 'Creando…' : 'Crear tarea'}</button>
            <button className={s.btnSec} onClick={onClose}>Cancelar</button>
          </div>
        ) : (
          <>
            <h3 className={s.subTit}>Comentarios e historial</h3>
            <form className={s.comentar} onSubmit={comentar}>
              <Avatar persona={agent} size={28} />
              <input value={comentario} onChange={(e) => setComentario(e.target.value)} placeholder="Escribí un comentario o una novedad…" />
              <button className={s.btnPri} disabled={!comentario.trim()}>Enviar</button>
            </form>
            <ol className={s.historial}>
              {actividad.map((a) => (
                <li key={a.id} className={a.accion === 'comentó' ? s.histComentario : ''}>
                  <Avatar persona={a.quien?.id ? { id: a.quien.id, name: a.quien.name } : null} size={22} />
                  <div>
                    <p><strong>{a.quien?.name ?? '—'}</strong> {a.accion === 'comentó' ? '' : a.accion} <span className={s.mute}>· {hace(aMs(a.at))}</span></p>
                    {a.texto && <p className={s.histTexto}>{a.texto}</p>}
                    {a.cambios?.map((c, i) => <p key={i} className={s.histCambio}>{describirCambio(c, { equipo, proyectos })}</p>)}
                  </div>
                </li>
              ))}
            </ol>
            <div className={s.acciones}>
              <button className={s.btnSec} onClick={() => { cambiar('archivada', true); onClose(); }}>Archivar tarea</button>
            </div>
          </>
        )}
      </div>
    </Drawer>
  );
}

function Campo({ label, children }) {
  return (
    <div className={s.campo}>
      <span className={s.label}>{label}</span>
      <div className={s.campoVal}>{children}</div>
    </div>
  );
}

// Texto que se guarda al salir del campo (o al instante si `vivo`, en una tarea nueva).
function Texto({ valor, onGuardar, multilinea, vivo, ...props }) {
  const [v, setV] = useState(valor);
  useEffect(() => { setV(valor); }, [valor]);
  const Tag = multilinea ? 'textarea' : 'input';
  return (
    <Tag
      {...props}
      value={v}
      rows={multilinea ? 5 : undefined}
      onChange={(e) => { setV(e.target.value); if (vivo) onGuardar(e.target.value); }}
      onBlur={() => { if (!vivo && v.trim() !== String(valor ?? '').trim() && (multilinea || v.trim())) onGuardar(v.trim()); }}
      onKeyDown={(e) => { if (!multilinea && e.key === 'Enter') e.currentTarget.blur(); }}
    />
  );
}
