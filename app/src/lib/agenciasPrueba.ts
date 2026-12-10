// Solo las cinco cuentas académicas acordadas; nunca acepta correos arbitrarios.
export const agenciasPrueba = ['Trujillo','Chimbote','Chiclayo','Piura','Tumbes'] as const;
export function correoAgencia(agencia: unknown): string | null {
 if(typeof agencia!=='string'||!agenciasPrueba.some(a=>a===agencia))return null;
 return 'asesor.'+agencia.toLowerCase()+'@prestamos.pe';
}
