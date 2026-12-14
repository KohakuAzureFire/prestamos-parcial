const unidades = 'CERO UN DOS TRES CUATRO CINCO SEIS SIETE OCHO NUEVE DIEZ ONCE DOCE TRECE CATORCE QUINCE DIECISÉIS DIECISIETE DIECIOCHO DIECINUEVE VEINTE VEINTIÚN VEINTIDÓS VEINTITRÉS VEINTICUATRO VEINTICINCO VEINTISÉIS VEINTISIETE VEINTIOCHO VEINTINUEVE'.split(' ');
const decenas = ['', '', '', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
const centenas = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];
function letras(n:number):string {
  if(n<30) return unidades[n];
  if(n<100) return decenas[Math.floor(n/10)] + (n%10 ? ' Y '+letras(n%10) : '');
  if(n===100) return 'CIEN';
  if(n<1000) return centenas[Math.floor(n/100)] + (n%100 ? ' '+letras(n%100) : '');
  const base=n>=1e6 ? 1e6 : 1000;
  const miles=Math.floor(n/base);
  const grupo=base===1000 ? (miles===1?'MIL':letras(miles)+' MIL')
    : (miles===1?'UN MILLÓN':letras(miles)+' MILLONES');
  return grupo+(n%base?' '+letras(n%base):'');
}
export function soles(importe:number) {
  const centimos=Math.round(importe*100);
  const n=Math.floor(centimos/100);
  return letras(n)+(n===1?' SOL':n>0 && n%1e6===0?' DE SOLES':' SOLES')+' CON '+String(centimos%100).padStart(2,'0')+'/100';
}
