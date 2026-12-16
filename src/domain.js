export const CATEGORIES = ['Red', 'Impresora', 'Equipo', 'CCTV', 'Otro'];
export const PRIORITIES = ['Baja', 'Media', 'Alta'];
export const STATUSES = ['Abierto', 'En atención', 'Resuelto'];
export const MODULES = ['tickets', 'productos'];

function text(value, label, min, max) {
  if (typeof value !== 'string') throw new Error(`${label}: escribe un texto.`);
  const normalized = value.trim();
  if (normalized.length < min || normalized.length > max)
    throw new Error(`${label}: usa entre ${min} y ${max} caracteres.`);
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(normalized))
    throw new Error(`${label}: contiene caracteres no válidos.`);
  return normalized;
}
function option(value, options, label) {
  if (!options.includes(value)) throw new Error(`${label}: selecciona una opción válida.`);
  return value;
}
export function validateTicket(raw) {
  return {
    titulo: text(raw.titulo, 'Título', 5, 120),
    sede: text(raw.sede, 'Sede', 2, 80),
    descripcion: text(raw.descripcion, 'Descripción', 10, 1500),
    categoria: option(raw.categoria, CATEGORIES, 'Categoría'),
    prioridad: option(raw.prioridad, PRIORITIES, 'Prioridad'),
    estado: option(raw.estado, STATUSES, 'Estado'),
  };
}
export function validateProduct(raw) {
  const codigo = text(raw.codigo, 'Código', 1, 30).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9_-]{0,29}$/.test(codigo))
    throw new Error('Código: usa letras sin acentos, números, guion o guion bajo.');
  const amount = String(raw.precio ?? '').trim();
  const quantity = String(raw.unidades ?? '').trim();
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(amount))
    throw new Error('Precio: usa un importe positivo o cero, con hasta dos decimales y punto decimal.');
  if (!/^\d{1,6}$/.test(quantity))
    throw new Error('Unidades: usa un entero de 0 a 999999.');
  const precioCentavos = Math.round(Number(amount) * 100);
  return {
    codigo,
    nombre: text(raw.nombre, 'Nombre', 2, 100),
    precio: precioCentavos / 100,
    proveedor: text(raw.proveedor, 'Proveedor', 2, 100),
    unidades: Number(quantity),
  };
}
export function validateConfig(raw) {
  const projectId = String(raw.projectId ?? '').trim();
  const apiKey = String(raw.apiKey ?? '').trim();
  if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId))
    throw new Error('Revisa el ID del proyecto de Firebase (no el nombre visible).');
  if (!/^AIza[A-Za-z0-9_-]{35}$/.test(apiKey))
    throw new Error('Revisa la clave API web de la configuración de Firebase.');
  return { projectId, apiKey };
}
export function validateCredentials(email, password) {
  const normalized = String(email).trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) throw new Error('Escribe un correo válido.');
  if (typeof password !== 'string' || password.length < 6 || password.length > 4096)
    throw new Error('Revisa la contraseña del usuario de prueba.');
  return { email: normalized, password };
}
export function encodeFields(data) {
  return Object.fromEntries(Object.entries(data).map(([key, value]) => {
    if (typeof value === 'string') return [key, { stringValue: value }];
    if (typeof value === 'number' && Number.isFinite(value))
      return [key, Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value }];
    throw new Error(`Tipo de dato no admitido: ${key}`);
  }));
}
export function decodeDocument(doc) {
  if (!doc?.name || !doc?.updateTime || !doc?.fields) throw new Error('Respuesta de datos incompleta.');
  const values = Object.fromEntries(Object.entries(doc.fields).map(([key, value]) => {
    if ('stringValue' in value) return [key, value.stringValue];
    if ('integerValue' in value) return [key, Number(value.integerValue)];
    if ('doubleValue' in value) return [key, value.doubleValue];
    if ('timestampValue' in value) return [key, value.timestampValue];
    throw new Error('La base contiene un tipo de dato no admitido.');
  }));
  return { ...values, id: doc.name.split('/').pop(), updateTime: doc.updateTime };
}
export function blankRecord(module) {
  return module === 'tickets'
    ? { titulo: '', sede: '', descripcion: '', categoria: 'Red', prioridad: 'Media', estado: 'Abierto' }
    : { codigo: '', nombre: '', precio: '', proveedor: '', unidades: '' };
}
