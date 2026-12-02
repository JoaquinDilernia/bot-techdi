import { NavLink, Outlet, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { EspacioProvider, useEspacio } from './EspacioContext';
import TareaPanel from './TareaPanel';
import { Avatar } from './ui';
import s from './Espacio.module.css';

// Marco del espacio interno: barra de arriba con las secciones y la tarea abierta
// (?tarea=<id> o ?tarea=nueva) como panel lateral, desde cualquier pantalla.
export default function EspacioLayout() {
  return (
    <EspacioProvider>
      <Marco />
    </EspacioProvider>
  );
}

function Marco() {
  const { agent, logout } = useAuth();
  const { error } = useEspacio();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tarea = params.get('tarea');

  function cerrarTarea() {
    const p = new URLSearchParams(params);
    ['tarea', 'proyecto', 'reunion', 'estado'].forEach((k) => p.delete(k));
    setParams(p, { replace: true });
  }

  const link = ({ isActive }) => `${s.tab} ${isActive ? s.tabActiva : ''}`;
  return (
    <div className={s.shell}>
      <header className={s.top}>
        <button className={s.marca} onClick={() => navigate('/hub')} title="Volver al inicio">
          <span className={s.marcaLogo}>T</span>
          <span className={s.marcaTxt}>TechDI <em>espacio</em></span>
        </button>
        <nav className={s.tabs}>
          <NavLink to="/proyectos" className={link}>Proyectos</NavLink>
          <NavLink to="/organizacion" end className={link}>Tablero</NavLink>
          <NavLink to="/organizacion/reuniones" className={link}>Reuniones</NavLink>
          <NavLink to="/organizacion/actividad" className={link}>Actividad</NavLink>
        </nav>
        <div className={s.topDer}>
          <button className={s.topBot} onClick={() => navigate('/dashboard')}>Bot ↗</button>
          <Avatar persona={agent} size={30} />
          <button className={s.topSalir} onClick={logout}>Salir</button>
        </div>
      </header>
      {error && <div className={s.aviso}>No se pudo actualizar: {error}</div>}
      <main className={s.main}>
        <Outlet />
      </main>
      {tarea && (
        <TareaPanel
          key={tarea}
          id={tarea === 'nueva' ? null : tarea}
          inicial={{ proyectoId: params.get('proyecto') || null, reunionId: params.get('reunion') || null, estado: params.get('estado') || 'pendiente' }}
          onClose={cerrarTarea}
        />
      )}
    </div>
  );
}
