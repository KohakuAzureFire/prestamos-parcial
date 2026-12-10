import {NextRequest,NextResponse} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {correoAgencia} from '@/lib/agenciasPrueba';

export const dynamic='force-dynamic';
export async function POST(request:NextRequest) {
 const responder=(mensaje:string,status:number)=>NextResponse.json({mensaje},{status,headers:{'Cache-Control':'no-store'}});
 const origin=request.headers.get('origin');
 let sameOrigin=false;
 try{const url=new URL(origin||'');sameOrigin=['http:','https:'].includes(url.protocol)&&url.host===request.headers.get('host');}catch{}
 if(!sameOrigin)return responder('Solicitud no permitida.',403);
 const password=process.env.DEMO_AGENCY_PASSWORD;
 if(!password)return responder('El acceso rápido no está habilitado. Usa tu correo y contraseña.',503);
 const body=await request.json().catch(()=>null);
 const email=correoAgencia(body?.agencia);
 if(!email)return responder('Agencia inválida.',400);
 const supabase=await createClient();
 const {data,error}=await supabase.auth.signInWithPassword({email,password});
 if(error||!data.user)return responder('No se pudo ingresar a esta cuenta. Usa tu correo y contraseña.',401);
 const {data:estado,error:sesionError}=await supabase.rpc('control_sesion',{p_accion:'iniciar'});
 if(sesionError||!estado?.ok){await supabase.auth.signOut({scope:'local'});return responder('No se pudo iniciar la sesión de agencia.',403);}
 return NextResponse.json({ok:true},{headers:{'Cache-Control':'no-store'}});
}
