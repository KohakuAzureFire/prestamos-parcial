import type {Situacion} from './operaciones';
export interface DatosManuales {tipo:'dni'|'ruc10'|'ruc20';documento:string;nombres:string;apellidos:string;razon_social:string;representante_dni:string}
export interface RelojPruebas {fecha:string;fecha_real:string;simulado:boolean;revision:number;fecha_minima:string|null}
export interface CuotaFinal {color:ResumenFinal["color"];id:string;numero_cuota:number;fecha_vencimiento:string;cuota_total:number;interes:number;amortizacion:number;saldo:number;capital_pendiente:number;interes_pendiente:number;mora_pendiente:number;mora_generada:number;saldo_cuota:number;pendiente:number;pagada:boolean;estado:string;pausa_hasta:string|null}
export interface ResumenFinal {fecha_judicial?:string|null;mora_detenida_judicial?:boolean;estado:'vigente'|'moroso'|'judicial'|'pagado';color:'rojo'|'amarillo'|'verde'|'negro'|'neutro';capital_pendiente:number;deuda_pendiente:number;mora_pendiente:number;atraso_desde:string|null;cuotas_mes:boolean;cuotas:CuotaFinal[];fecha_cotizacion:string}
export type CuotaVisible = Pick<CuotaFinal,'id'|'numero_cuota'|'fecha_vencimiento'|'pendiente'|'mora_pendiente'|'estado'|'color'|'pausa_hasta'>;
export interface FilaFinal {id:string;monto:number;cliente:string;documento:string;agencia:string;otra_sucursal:boolean;judicial:boolean;cuotas_visibles:CuotaVisible[]}
export interface ConsultaManual {cliente:{dni:string|null;nombres:string;apellidos:string;ruc:string|null;razon_social:string|null}|null;representante:{dni:string;nombres:string;apellidos:string}|null;situacion:Situacion}
export const etiquetasFinal:Record<string,string>={vigente:'Vigente',moroso:'Moroso',judicial:'Judicial',legal:'Recuperación judicial',pagado:'Pagado',efectivo:'Efectivo',yape:'Yape',transferencia:'Transferencia'};
