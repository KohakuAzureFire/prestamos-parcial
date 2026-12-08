export const dynamic='force-dynamic';
import {obtenerPanel} from '@/lib/panel';
import PrestamoManual from '@/components/PrestamoManual';
export default async function Nuevo(){
 const {asesor,agencia,reloj}=await obtenerPanel();
 return <PrestamoManual key={reloj.revision+reloj.fecha} reloj={reloj} agencia={agencia} asesor={asesor.nombre_completo}/>;
}
