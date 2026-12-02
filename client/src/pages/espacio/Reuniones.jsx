import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useEspacio } from './EspacioContext';
import { Vacio } from './ui';
import { fechaCorta, hoyISO } from '../../lib/org';
import s from './Espacio.module.css';

// Reuniones de equipo (los domingos y el día nuevo): cada una guarda el repaso
// de pendientes, las notas de la bajada de línea y las tareas que salieron.
export default function Reuniones() {
  const { pedir } = useEspacio();
  const navigate = useNavigate();
  const [reuniones, setReuniones] = useState(null);
  const [fecha, setFecha] = useState(hoyISO());
  const [titulo, setTitulo] = useState('');
  const [error, setError] = useState('');

  const cargar = useCallback(async () => {
    try { setReuniones((await pedir('/api/org/reuniones')).reuniones ?? []); } catch (e) { setError(e.message); }
  }, [pedir]);
  useEffect(() => { cargar(); }, [cargar]);

  async function crear(e) {
    e.preventDefault();
    try {
      const { reunion } = await pedir('/api/org/reuniones', { method: 'POST', body: { fecha, titulo } });
      navigate(`/organizacion/reuniones/${reunion.id}`);
    } catch (err) { setError(err.message); }
  }

  return (
    <div className={s.pagina}>
      <div className={s.pagHead}>
        <div>
          <h1 className={s.h1}>Reuniones</h1>
          <p className={s.mute}>Abrí la reunión y repasen juntos: qué se hizo desde la anterior, qué está trabado y qué sigue.</p>
        </div>
      </div>

      <form className={s.nuevaReunion} onSubmit={crear}>
        <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
        <input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Reunión de equipo" />
        <button className={s.btnPri}>Empezar reunión</button>
      </form>
      {error && <p className={s.error}>{error}</p>}

      {reuniones && !reuniones.length && <Vacio titulo="Todavía no hubo reuniones" texto="La primera arma el repaso con todo lo que esté abierto." />}
      <div className={s.reunionLista}>
        {(reuniones ?? []).map((r) => (
          <button key={r.id} className={s.reunionItem} onClick={() => navigate(`/organizacion/reuniones/${r.id}`)}>
            <span className={s.reunionFecha}>{fechaCorta(r.fecha)}</span>
            <span className={s.flex1}>
              <strong>{r.titulo}</strong>
              <span className={s.mute}>{r.notas ? `${r.notas.slice(0, 120)}${r.notas.length > 120 ? '…' : ''}` : 'Sin notas'}</span>
            </span>
            <span className={r.estado === 'cerrada' ? s.badgeOk : s.badgeAbierta}>{r.estado === 'cerrada' ? 'Cerrada' : 'Abierta'}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
