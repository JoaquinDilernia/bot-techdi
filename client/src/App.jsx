import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { BrandProvider } from './contexts/BrandContext';
import { setLogoutHandler } from './lib/api';
import Layout, { homePath } from './components/Layout/Layout.jsx';
import Dashboard     from './pages/Dashboard.jsx';
import Conversations from './pages/Conversations.jsx';
import Simulator     from './pages/Simulator.jsx';
import KnowledgeBase from './pages/KnowledgeBase.jsx';
import Config        from './pages/Config.jsx';
import Labels        from './pages/Labels.jsx';
import Profile       from './pages/Profile.jsx';
import Stats         from './pages/Stats.jsx';
import Login         from './pages/Login.jsx';
import QuickReplies  from './pages/QuickReplies.jsx';
import Templates     from './pages/Templates.jsx';
import Costs         from './pages/Costs.jsx';
import Areas         from './pages/Areas.jsx';
import Tickets       from './pages/Tickets.jsx';
import Customers     from './pages/Customers.jsx';
import Campaigns     from './pages/Campaigns.jsx';
import Prospects     from './pages/Prospects.jsx';
import Hub           from './pages/Hub.jsx';
import UsuariosAccesos from './pages/UsuariosAccesos.jsx';
import EspacioLayout from './pages/espacio/EspacioLayout.jsx';
import Proyectos     from './pages/espacio/Proyectos.jsx';
import ProyectoDetalle from './pages/espacio/ProyectoDetalle.jsx';
import Tablero       from './pages/espacio/Tablero.jsx';
import Reuniones     from './pages/espacio/Reuniones.jsx';
import Reunion       from './pages/espacio/Reunion.jsx';
import Actividad     from './pages/espacio/Actividad.jsx';

export default function App() {
  return (
    <AuthProvider>
      <BrandProvider>
        <HashRouter>
          <AppRoutes />
        </HashRouter>
      </BrandProvider>
    </AuthProvider>
  );
}

function AppRoutes() {
  const { agent, loading, logout } = useAuth();
  setLogoutHandler(logout);

  if (loading) return null;

  // Equipo TechDI (admin / atención al cliente): inicio con áreas. Operadores: directo al bot.
  const equipo = agent?.role === 'admin' || agent?.role === 'atencion_cliente';
  const inicio = equipo ? '/hub' : homePath(agent?.role);
  const soloEquipo = (el) => (!agent ? <Navigate to="/login" replace /> : equipo ? el : <Navigate to={homePath(agent.role)} replace />);

  return (
    <Routes>
        <Route path="/login" element={agent ? <Navigate to={inicio} replace /> : <Login />} />
        <Route path="/hub" element={soloEquipo(<Hub />)} />
        <Route path="/usuarios" element={!agent ? <Navigate to="/login" replace /> : agent.role === 'admin' ? <UsuariosAccesos /> : <Navigate to={inicio} replace />} />
        {/* Espacio interno de TechDI: proyectos y organización */}
        <Route element={soloEquipo(<EspacioLayout />)}>
          <Route path="/proyectos"     element={<Proyectos />} />
          <Route path="/proyectos/:id" element={<ProyectoDetalle />} />
          <Route path="/organizacion"  element={<Tablero />} />
          <Route path="/organizacion/reuniones"     element={<Reuniones />} />
          <Route path="/organizacion/reuniones/:id" element={<Reunion />} />
          <Route path="/organizacion/actividad"     element={<Actividad />} />
        </Route>
        <Route path="/" element={agent ? <Layout /> : <Navigate to="/login" replace />}>
          <Route index element={<Navigate to={inicio} replace />} />
          <Route path="dashboard"     element={<Dashboard />} />
          <Route path="conversations" element={<Conversations />} />
          <Route path="customers"     element={<Customers />} />
          <Route path="campaigns"     element={<Campaigns />} />
          <Route path="prospects"     element={<Prospects />} />
          <Route path="simulator"     element={<Simulator />} />
          <Route path="knowledge"     element={<KnowledgeBase />} />
          <Route path="config"        element={<Config />} />
          <Route path="labels"        element={<Labels />} />
          <Route path="profile"       element={<Profile />} />
          <Route path="stats"         element={<Stats />} />
          <Route path="quick-replies" element={<QuickReplies />} />
          <Route path="templates"     element={<Templates />} />
          <Route path="costs"         element={<Costs />} />
          <Route path="areas"         element={<Areas />} />
          <Route path="users" element={<Navigate to="/usuarios" replace />} />
          <Route path="tickets"       element={<Tickets />} />
        </Route>
      </Routes>
  );
}
