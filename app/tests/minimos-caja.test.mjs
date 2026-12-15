import assert from 'node:assert/strict';
import { revisarCaja, saldoCobrable } from '../src/lib/reglasCaja.ts';
const efectivo = importe => ({medio:'efectivo',importe});
const digital = importe => ({medio:'tarjeta',importe});
assert.equal(revisarCaja(1099,[digital('10')]).fila,0);
assert.deepEqual(revisarCaja(1099,[digital('10')]).sugerencias,[949,1099]);
assert.deepEqual(revisarCaja(1099,[efectivo('10')]).sugerencias,[940]);
assert.equal(revisarCaja(1099,[digital('10.49'),efectivo('0.5')]),null);
assert.equal(revisarCaja(1099,[digital('9.49'),digital('1.5')]),null);
assert.equal(revisarCaja(1099,[efectivo('0.1'),digital('9.9')]).fila,1);
assert.equal(revisarCaja(1099,[efectivo('0.1'),digital('10.89')]),null);
assert.equal(revisarCaja(10,[efectivo('0.1')]),null);
assert.ok(revisarCaja(100,[efectivo('0.01')]));
assert.ok(revisarCaja(100,[efectivo('0.11')]));
assert.ok(revisarCaja(199,[digital('0.99')]));
assert.ok(revisarCaja(200,[digital('1.001')]));
assert.equal(revisarCaja(150,[digital('1.50')]),null);
assert.match(revisarCaja(500,[digital('1.00')]).mensaje,/Tarjeta admite desde S\/ 1,50/);
assert.match(revisarCaja(500,[{medio:'mp',importe:'1.49'}]).mensaje,/QR admite desde S\/ 1,50/);
for (let saldo=0;saldo<=300;saldo++){
  if(!saldoCobrable(saldo)) continue;
  for(const crear of [efectivo,digital]){
    for(let n=1;n<=saldo;n++){
      const problema=revisarCaja(saldo,[crear((n/100).toFixed(2))]);
      assert.equal(!problema,(crear===efectivo?n%10===0:n>=150) && (saldo-n>=150 || (saldo-n)%10===0));
      for(const opcion of problema?.sugerencias??[])
        assert.equal(revisarCaja(saldo,[crear((opcion/100).toFixed(2))]),null);
    }
  }
}
console.log('PASS validación por medio, saldo tras cada abono y sugerencias cobrables');

import { minimoMedio } from '../src/lib/reglasCaja.ts';
const transferencia = importe => ({medio:'transferencia',importe});
assert.equal(minimoMedio('transferencia'),2500);
assert.match(revisarCaja(5000,[transferencia('24.99')]).mensaje,/desde S\/ 25,00/);
assert.equal(revisarCaja(5000,[transferencia('25')]),null);
assert.equal(revisarCaja(2500,[transferencia('25.00')]),null);
assert.match(revisarCaja(2499,[transferencia('24.99')]).mensaje,/menor a S\/ 25,00/);
// Combinar: efectivo primero y transferencia por el resto, o al revés.
assert.equal(revisarCaja(3000,[efectivo('5'),transferencia('25')]),null);
assert.equal(revisarCaja(3000,[transferencia('25'),digital('5')]),null);
assert.deepEqual(revisarCaja(3000,[transferencia('29.95')]).sugerencias,[2850,3000]);
assert.deepEqual(revisarCaja(2550,[transferencia('25.45')]).sugerencias,[2550]);
console.log('PASS transferencia: mínimo de S/ 25, saldo menor y combinación con otros medios');

import { maximoMedio, fueraDeLimite, soles } from '../src/lib/reglasCaja.ts';
const yape = importe => ({medio:'yape',importe});
// Yape: Mercado Pago rechazó al crear S/ 1,00–1,10; se adopta S/ 1,50 y máximo S/ 2 000.
assert.equal(minimoMedio('yape'),150);
assert.match(revisarCaja(5000,[yape('1.10')]).mensaje,/Yape admite desde S\/ 1,50/);
assert.match(revisarCaja(5000,[yape('1.49')]).mensaje,/desde S\/ 1,50/);
assert.equal(revisarCaja(5000,[yape('1.50')]),null);
assert.match(revisarCaja(149,[yape('1.49')]).mensaje,/menor a S\/ 1,50, mínimo de Yape/);
const grande = revisarCaja(500000,[yape('2000.01')]);
assert.match(grande.mensaje,/máximo de Yape es S\/ 2 000,00/);
assert.deepEqual(grande.sugerencias,[200000]);
assert.equal(revisarCaja(500000,[yape('2000')]),null);
// Pagar más de S/ 2 000 combinando dos Yape o Yape y otro medio.
assert.equal(revisarCaja(300000,[yape('2000'),yape('1000')]),null);
assert.equal(revisarCaja(300000,[yape('2000'),efectivo('1000')]),null);
// Sugerencias dentro del rango del medio.
assert.deepEqual(revisarCaja(205,[yape('2.00')]).sugerencias,[205]);
// Máximos del resto de medios.
assert.equal(maximoMedio('transferencia'),1000000);
assert.match(revisarCaja(2000000,[{medio:'transferencia',importe:'10000.01'}]).mensaje,/máximo de Transferencia es S\/ 10 000,00/);
assert.match(revisarCaja(4000000,[{medio:'tarjeta',importe:'30000.01'}]).mensaje,/máximo de Tarjeta/);
assert.equal(maximoMedio('efectivo'),Infinity);
assert.equal(revisarCaja(4000000,[efectivo('35000')]),null);
assert.equal(fueraDeLimite('mp',150),null);
assert.match(fueraDeLimite('tarjeta',100),/desde S\/ 1,50/);
assert.equal(soles(123456789),'S/ 1 234 567,89');
console.log('PASS límites por medio: mínimo y máximo de Yape, tarjeta y transferencia, sugerencias y combinación');

// Caso real: saldo S/ 3,87. El efectivo sugerido deja al menos S/ 1,50 para Yape, no S/ 1,07.
const caso = revisarCaja(387,[efectivo('2.8')]);
assert.match(caso.mensaje,/Quedaría S\/ 1,07.*mínimo S\/ 1,50/);
assert.deepEqual(caso.sugerencias,[230]);
assert.equal(revisarCaja(387,[efectivo('2.3')]),null);
assert.equal(revisarCaja(387,[efectivo('2.3'),yape('1.57')]),null);
assert.equal(revisarCaja(387,[yape('3.87')]),null);
// Un resto múltiplo de S/ 0,10 sigue permitido aunque sea menor a S/ 1,50.
assert.equal(revisarCaja(387,[yape('2.67')]),null);
assert.ok(revisarCaja(387,[yape('2.80')]));
console.log('PASS saldo restante pagable en efectivo o con Yape');
