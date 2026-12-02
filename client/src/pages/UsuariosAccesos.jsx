import { useNavigate } from 'react-router-dom';
import Users from './Users.jsx';
import styles from './UsuariosAccesos.module.css';

// Usuarios y accesos: vive en el Hub (no dentro del bot) porque define a qué
// áreas entra cada uno. Solo admins.
export default function UsuariosAccesos() {
  const navigate = useNavigate();
  return (
    <div className={styles.wrap}>
      <header className={styles.top}>
        <button type="button" className={styles.back} onClick={() => navigate('/hub')}>← Volver al inicio</button>
        <span className={styles.brand}>TechDI · Usuarios y accesos</span>
      </header>
      <div className={styles.body}><Users /></div>
    </div>
  );
}
