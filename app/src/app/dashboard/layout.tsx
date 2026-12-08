// src/app/dashboard/layout.tsx
export const dynamic = 'force-dynamic';
import {obtenerPanel} from '@/lib/panel';
import ControlSesion from '@/components/ControlSesion';
import Sidebar from '@/components/Sidebar';
import Icon from '@/components/Icon';
import FechasPrueba from '@/components/FechasPrueba';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const {asesor,reloj,agencia,sesion}=await obtenerPanel();
  const agenciaLabel=/^agencia\b/i.test(agencia)?agencia:`Agencia ${agencia}`;
  return (
    <div className="app-shell">
      <Sidebar />
      <div className="app-workspace">
        <header className="app-topbar">

          <div className="topbar-user"><span className="user-symbol"><Icon name="user"/></span><span>{asesor?.nombre_completo || 'Asesor'} <span className="topbar-role">· Asesor</span></span></div>
          <div className="topbar-agency"><Icon name="building"/><span>{agenciaLabel}</span></div>
          <time><Icon name="calendar"/>{new Intl.DateTimeFormat('es-PE',{day:'numeric',month:'short',year:'numeric',timeZone:'America/Lima'}).format(new Date())}</time>
          <ControlSesion usuario={asesor.id} sesion={sesion}/>
        </header>
        <main id="contenido" className="app-main"><FechasPrueba key={reloj.revision+reloj.fecha} reloj={reloj}/>{children}</main>
      </div>
    </div>
  );
}
