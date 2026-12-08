import {redirect} from 'next/navigation';
export default async function Pagos({searchParams}:{searchParams:Promise<{prestamo_id?:string}>}){const {prestamo_id}=await searchParams;redirect(prestamo_id&&/^[a-f0-9-]{36}$/i.test(prestamo_id)?'/dashboard/prestamos/'+prestamo_id+'#registrar-abono':'/dashboard/prestamos');}
