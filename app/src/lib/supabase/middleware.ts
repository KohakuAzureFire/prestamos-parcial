import {createServerClient} from '@supabase/ssr';
import {NextResponse,type NextRequest} from 'next/server';

export async function updateSession(request:NextRequest){
 let response=NextResponse.next({request});
 const supabase=createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{cookies:{
  getAll:()=>request.cookies.getAll(),
  setAll(cookies){cookies.forEach(({name,value})=>request.cookies.set(name,value));response=NextResponse.next({request});cookies.forEach(({name,value,options})=>response.cookies.set(name,value,options));}
 }});
 // Firma y renovación de cookies; cada RPC autoriza la operación en la base.
 const {data,error}=await supabase.auth.getClaims();
 const login=request.nextUrl.pathname==='/login';
 let destination:string|null=null;
 if((error||!data?.claims)&&!login)destination='/login?sesion=invalida';
 if(data?.claims&&login){
  const {data:estado}=await supabase.rpc('control_sesion',{p_accion:'estado'});
  if(estado?.ok)destination='/dashboard/prestamos';
 }
 if(destination){const redirected=NextResponse.redirect(new URL(destination,request.url));response.cookies.getAll().forEach(c=>redirected.cookies.set(c));response=redirected;}
 response.headers.set('Cache-Control','private, no-store');
 return response;
}
