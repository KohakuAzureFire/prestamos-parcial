'use client';
// El SDK se necesita al confirmar una operación, no para leer la cartera.
export async function clienteAcciones(){
 const {createClient}=await import('./supabase/client');
 return createClient();
}
