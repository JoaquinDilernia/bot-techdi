import { useEffect } from 'react';
import { iniciales, colorPersona, colorProyecto, ESTADO } from '../../lib/org';
import s from './Espacio.module.css';

export function Avatar({ persona, size = 26, title }) {
  if (!persona) return <span className={s.avatarVacio} style={{ width: size, height: size }} title={title ?? 'Sin asignar'}>?</span>;
  return (
    <span className={s.avatar} style={{ width: size, height: size, fontSize: size * 0.4, background: colorPersona(persona.id) }} title={title ?? persona.name}>
      {iniciales(persona.name)}
    </span>
  );
}

export function ProyectoChip({ proyecto, onClick }) {
  if (!proyecto) return null;
  return (
    <span className={s.proyChip} onClick={onClick} style={{ '--c': colorProyecto(proyecto) }}>
      <i />{proyecto.nombre}
    </span>
  );
}

export function EstadoChip({ estado }) {
  const e = ESTADO[estado] ?? ESTADO.pendiente;
  return <span className={s.estadoChip} style={{ '--c': e.color }}>{e.label}</span>;
}

// Panel lateral (o pantalla completa en el celular). Se cierra con Esc o tocando afuera.
export function Drawer({ onClose, children, ancho = 560 }) {
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className={s.drawerFondo} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <aside className={s.drawer} style={{ width: ancho }}>{children}</aside>
    </div>
  );
}

export function Vacio({ titulo, texto, children }) {
  return (
    <div className={s.vacio}>
      <strong>{titulo}</strong>
      {texto && <p>{texto}</p>}
      {children}
    </div>
  );
}
