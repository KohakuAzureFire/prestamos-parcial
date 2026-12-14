import assert from 'node:assert/strict';
import { revisarCaja, saldoCobrable } from '../src/lib/reglasCaja.ts';
const efectivo = importe => ({medio:'efectivo',importe});
const digital = importe => ({medio:'yape',importe});
assert.equal(revisarCaja(1099,[digital('10')]).fila,0);
assert.deepEqual(revisarCaja(1099,[digital('10')]).sugerencias,[999,1099]);
assert.deepEqual(revisarCaja(1099,[efectivo('10')]).sugerencias,[990]);
assert.equal(revisarCaja(1099,[digital('10.49'),efectivo('0.5')]),null);
assert.equal(revisarCaja(1099,[digital('9.99'),digital('1')]),null);
assert.equal(revisarCaja(1099,[efectivo('0.1'),digital('9.9')]).fila,1);
assert.equal(revisarCaja(1099,[efectivo('0.1'),digital('10.89')]),null);
assert.equal(revisarCaja(10,[efectivo('0.1')]),null);
assert.ok(revisarCaja(100,[efectivo('0.01')]));
assert.ok(revisarCaja(100,[efectivo('0.11')]));
assert.ok(revisarCaja(199,[digital('0.99')]));
assert.ok(revisarCaja(200,[digital('1.001')]));
assert.equal(revisarCaja(100,[digital('1.00')]),null);
for (let saldo=0;saldo<=300;saldo++){
  if(!saldoCobrable(saldo)) continue;
  for(const crear of [efectivo,digital]){
    for(let n=1;n<=saldo;n++){
      const problema=revisarCaja(saldo,[crear((n/100).toFixed(2))]);
      assert.equal(!problema,(crear===efectivo?n%10===0:n>=100) && (saldo-n>=100 || (saldo-n)%10===0));
      for(const opcion of problema?.sugerencias??[])
        assert.equal(revisarCaja(saldo,[crear((opcion/100).toFixed(2))]),null);
    }
  }
}
console.log('PASS validación por medio, saldo tras cada abono y sugerencias cobrables');
