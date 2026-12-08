export const dynamic='force-dynamic';
import {obtenerPanel} from '@/lib/panel';
import PrestamoManual from '@/components/PrestamoManual';
export default async function Nuevo(){
 const {reloj}=await obtenerPanel();
 return <PrestamoManual key={reloj.revision+reloj.fecha} reloj={reloj}/>;
}
