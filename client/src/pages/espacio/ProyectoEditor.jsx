import { useState } from 'react';
import { useEspacio } from './EspacioContext';
import { Drawer } from './ui';
import { COLORES_PROYECTO } from '../../lib/org';
import s from './Espacio.module.css';

const VACIO_CONTACTO = { nombre: '', telefono: '', email: '' };
const VACIO_LINK = { label: '', url: '' };
const ESTADOS = [['activo', 'Activo'], ['desarrollo', 'En desarrollo'], ['pausado', 'Pausado'], ['finalizado', 'Finalizado']];

// Alta / edición de un proyecto: datos, color, accesos (links) y contactos de
// WhatsApp (el bot los usa para abrir tickets con el proyecto correcto).
export default function ProyectoEditor({ proyecto, onClose, onGuardado }) {
  const { guardarProyecto, bots } = useEspacio();
  const [p, setP] = useState(() => ({
    nombre: '', empresa: '', descripcion: '', estado: 'activo', color: COLORES_PROYECTO[0], botId: '',
    ...proyecto,
    links: proyecto.links?.length ? proyecto.links.map((l) => ({ ...l })) : [{ label: 'Panel', url: '' }],
    contactos: proyecto.contactos?.length ? proyecto.contactos.map((c) => ({ ...c })) : [{ ...VACIO_CONTACTO }],
  }));
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  const set = (k, v) => setP((x) => ({ ...x, [k]: v }));
  const setItem = (lista, i, k, v) => set(lista, p[lista].map((it, j) => (j === i ? { ...it, [k]: v } : it)));
  const quitar = (lista, i) => set(lista, p[lista].filter((_, j) => j !== i));

  async function guardar() {
    if (!p.nombre.trim() || !p.empresa.trim()) return setError('Nombre y empresa son obligatorios');
    const malos = p.links.filter((l) => l.url.trim() && !/^https?:\/\//i.test(l.url.trim()));
    if (malos.length) return setError('Los links tienen que empezar con https://');
    setGuardando(true);
    setError('');
    try {
      const guardado = await guardarProyecto({
        ...p,
        links: p.links.filter((l) => l.url.trim()).map((l) => ({ label: l.label.trim(), url: l.url.trim() })),
        contactos: p.contactos.filter((c) => c.telefono.trim() || c.nombre.trim()),
      });
      onGuardado(guardado);
    } catch (e) {
      setError(e.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Drawer onClose={onClose} ancho={600}>
      <div className={s.drawerHead}>
        <strong>{p.id ? 'Editar proyecto' : 'Nuevo proyecto'}</strong>
        <button className={s.cerrar} onClick={onClose} aria-label="Cerrar">✕</button>
      </div>
      <div className={s.drawerCuerpo}>
        <div className={s.dosCol}>
          <label className={s.fld}><span className={s.label}>Nombre</span><input value={p.nombre} onChange={(e) => set('nombre', e.target.value)} placeholder="Ej: LINEA126" autoFocus /></label>
          <label className={s.fld}><span className={s.label}>Empresa / cliente</span><input value={p.empresa} onChange={(e) => set('empresa', e.target.value)} /></label>
        </div>
        <label className={s.fld}><span className={s.label}>Descripción</span><textarea rows={3} value={p.descripcion} onChange={(e) => set('descripcion', e.target.value)} placeholder="Qué le hacemos: bot, web, panel…" /></label>

        <div className={s.dosCol}>
          <div className={s.fld}>
            <span className={s.label}>Estado</span>
            <select value={p.estado} onChange={(e) => set('estado', e.target.value)}>
              {ESTADOS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div className={s.fld}>
            <span className={s.label}>Color</span>
            <div className={s.colores}>
              {COLORES_PROYECTO.map((c) => (
                <button key={c} type="button" className={`${s.color} ${p.color === c ? s.colorOn : ''}`} style={{ background: c }} onClick={() => set('color', c)} aria-label={c} />
              ))}
            </div>
          </div>
        </div>

        <div className={s.fld}>
          <span className={s.label}>Bot (para ver el gasto de IA)</span>
          <select value={p.botId ?? ''} onChange={(e) => set('botId', e.target.value)}>
            <option value="">Sin bot</option>
            {[...new Set([...(bots ?? []), ...(p.botId ? [p.botId] : [])])].map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </div>

        <h3 className={s.subTit}>Accesos</h3>
        <p className={s.mute}>El primero es el botón principal de la tarjeta (normalmente, el panel).</p>
        {p.links.map((l, i) => (
          <div key={i} className={s.fila}>
            <input className={s.filaCorta} value={l.label} onChange={(e) => setItem('links', i, 'label', e.target.value)} placeholder="Panel, Web, Railway…" />
            <input value={l.url} onChange={(e) => setItem('links', i, 'url', e.target.value)} placeholder="https://…" />
            <button type="button" className={s.quitar} onClick={() => quitar('links', i)} aria-label="Quitar">✕</button>
          </div>
        ))}
        <button type="button" className={s.btnTexto} onClick={() => set('links', [...p.links, { ...VACIO_LINK }])}>+ Agregar acceso</button>

        <h3 className={s.subTit}>Contactos del cliente</h3>
        <p className={s.mute}>Si escriben al WhatsApp de TechDI, el bot reconoce el proyecto por el teléfono.</p>
        {p.contactos.map((c, i) => (
          <div key={i} className={s.fila}>
            <input value={c.nombre} onChange={(e) => setItem('contactos', i, 'nombre', e.target.value)} placeholder="Nombre" />
            <input value={c.telefono} onChange={(e) => setItem('contactos', i, 'telefono', e.target.value)} placeholder="Teléfono (5491100000000)" />
            <input value={c.email ?? ''} onChange={(e) => setItem('contactos', i, 'email', e.target.value)} placeholder="Email" />
            <button type="button" className={s.quitar} onClick={() => quitar('contactos', i)} aria-label="Quitar">✕</button>
          </div>
        ))}
        <button type="button" className={s.btnTexto} onClick={() => set('contactos', [...p.contactos, { ...VACIO_CONTACTO }])}>+ Agregar contacto</button>

        {error && <p className={s.error}>{error}</p>}
        <div className={s.acciones}>
          <button className={s.btnPri} onClick={guardar} disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
          <button className={s.btnSec} onClick={onClose}>Cancelar</button>
        </div>
      </div>
    </Drawer>
  );
}
