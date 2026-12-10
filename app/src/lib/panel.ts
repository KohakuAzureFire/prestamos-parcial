import 'server-only';
import {cache} from 'react';
import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import type {RelojPruebas} from '@/lib/examenFinal';

interface Panel {sesion:{ok:boolean;vence:null;servidor:string;motivo?:string};asesor:{id:string;nombre_completo:string};agencia:string;reloj:RelojPruebas}

// React.cache se limita al render de esta petición: no comparte identidad ni saldos.
export const obtenerPanel=cache(async():Promise<Panel>=>{
 const {data,error}=await (await createClient()).rpc('final_panel');
 if(error?.code==='42501')redirect('/login?sesion=invalida');
 if(error||!data)throw new Error('No se pudo cargar el panel. Vuelve a intentarlo.');
 return data as Panel;
});
