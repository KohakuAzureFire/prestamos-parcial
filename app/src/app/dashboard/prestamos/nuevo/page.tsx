export const dynamic='force-dynamic';
import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import PrestamoManual from '@/components/PrestamoManual';
export default async function Nuevo(){
 const s=await createClient();const {data:{user}}=await s.auth.getUser();if(!user)redirect('/login');
 const {data:a}=await s.from('asesores').select('nombre_completo,agencias(nombre)').eq('id',user.id).single();
 if(!a)throw new Error('No se pudo identificar la agencia.');
 const {data:reloj,error}=await s.rpc('final_contexto_fecha');if(error||!reloj)throw new Error('No se pudo consultar la fecha del sistema.');
 return <PrestamoManual key={reloj.revision+reloj.fecha} reloj={reloj} agencia={(a.agencias as unknown as {nombre:string}).nombre} asesor={a.nombre_completo}/>;
}
