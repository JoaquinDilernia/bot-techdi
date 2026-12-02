import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import styles from './Hub.module.css';

// Inicio del panel de TechDI: el bot es un área más, al lado del espacio interno.
export default function Hub() {
  const { agent, logout } = useAuth();
  const navigate = useNavigate();
  const esAdmin = agent?.role === 'admin';

  const areas = [
    { key: 'proyectos', title: 'Proyectos', desc: 'Cada cliente con el acceso a su panel, sus tareas y lo que cambió.', to: '/proyectos', tono: '#2563eb' },
    { key: 'organizacion', title: 'Organización', desc: 'Tablero de pendientes del equipo, reuniones y bajada de línea.', to: '/organizacion', tono: '#7c3aed' },
    { key: 'bot', title: 'Bot de WhatsApp', desc: 'Conversaciones, leads, tickets de soporte, difusiones y estadísticas.', to: '/dashboard', tono: '#0f766e' },
    ...(esAdmin ? [{ key: 'usuarios', title: 'Usuarios y accesos', desc: 'Quién entra al panel y con qué rol.', to: '/usuarios', tono: '#475569' }] : []),
  ];

  return (
    <div className={styles.wrap}>
      <div className={styles.inner}>
        <header className={styles.head}>
          <span className={styles.brand}>TechDI</span>
          <h1 className={styles.title}>Hola, {agent?.name?.split(' ')[0] ?? 'equipo'}</h1>
          <p className={styles.sub}>¿Con qué arrancamos?</p>
        </header>

        <div className={styles.grid}>
          {areas.map((a) => (
            <button key={a.key} className={styles.card} style={{ '--tono': a.tono }} onClick={() => navigate(a.to)}>
              <span className={styles.cardTitle}>{a.title}</span>
              <span className={styles.cardDesc}>{a.desc}</span>
              <span className={styles.cardGo}>Entrar →</span>
            </button>
          ))}
        </div>

        <button className={styles.logout} onClick={logout}>Cerrar sesión</button>
      </div>
    </div>
  );
}
