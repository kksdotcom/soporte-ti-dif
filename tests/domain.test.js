import test from 'node:test';
import assert from 'node:assert/strict';
import { validateTicket, validateProduct, encodeFields, decodeDocument } from '../src/domain.js';
test('valida reportes', () => {
  const ticket = { titulo: 'Falla de red', sede: 'Central', descripcion: 'Sin conexión de red', categoria: 'Red', prioridad: 'Alta', estado: 'Abierto' };
  assert.equal(validateTicket(ticket).prioridad, 'Alta');
  assert.throws(() => validateTicket({ ...ticket, estado: 'Inválido' }));
});
test('valida inventario y precios', () => {
  const product = { codigo: 'lap-001', nombre: 'Laptop', precio: '4599.99', proveedor: 'DIF', unidades: '8' };
  assert.equal(validateProduct(product).codigo, 'LAP-001');
  assert.equal(validateProduct(product).precio, 4599.99);
  assert.throws(() => validateProduct({ ...product, unidades: '-1' }));
});
test('codifica y decodifica campos', () => {
  const fields = encodeFields({ nombre: 'Laptop', unidades: 8, precio: 4599.99 });
  const decoded = decodeDocument({ name: 'productos/LAP-001', updateTime: '2026-12-15T00:00:00Z', fields });
  assert.equal(decoded.unidades, 8);
  assert.equal(decoded.precio, 4599.99);
});
