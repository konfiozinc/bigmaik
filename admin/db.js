/* BIG MAIK · capa de datos del panel (BIG-004.1)
 *
 * TODA la persistencia pasa por aquí. `admin.js` no toca `localStorage` nunca:
 * solo pinta y escucha clics. Cuando llegue BIG-005 se sustituye el interior de
 * estas funciones por llamadas a Firebase RTDB y el resto del panel no cambia.
 *
 * API:
 *   leer()                      → objeto completo (con migración y tolerancia a daños)
 *   guardar(datos)              → escribe todo
 *   borrar()                    → elimina la clave (vuelve a la semilla en la próxima lectura)
 *   get(ruta)                   → valor por ruta con puntos, p. ej. 'horarios.lunes.abre'
 *   set(ruta, valor)            → asigna por ruta y guarda
 *   listar(coleccion)           → array de una colección
 *   alta(coleccion, item)       → añade con id generado y devuelve el item
 *   actualizar(coleccion, id, cambios)
 *   eliminar(coleccion, id)
 *   exportar()                  → JSON en texto, para descargar
 */

import { PRODUCTOS, BORRADORES, CATEGORIAS, CONFIGURACION } from '../assets/js/data-seed.js';

export const CLAVE = 'bigmaik_admin_local';
export const VERSION = 2;

export const DIAS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];

export const ESTADOS_PEDIDO = ['pendiente', 'confirmado', 'en-preparacion', 'entregado', 'cancelado'];

const clonar = (x) => JSON.parse(JSON.stringify(x));

/* Nuevas colecciones: arrancan VACÍAS o neutras. No se inventan horarios,
   promociones, reseñas, tarifas ni fotografías del cliente. */
function semilla() {
  const horarios = {};
  DIAS.forEach(d => { horarios[d] = { abre: '', cierra: '', cerrado: false }; });

  return {
    v: VERSION,
    productos: [
      ...(PRODUCTOS || []).map((p, i) => Object.assign(clonar(p), { destacado: false, orden: i + 1 })),
      ...(BORRADORES || []).map((p, i) => Object.assign(clonar(p), { destacado: false, orden: (PRODUCTOS || []).length + i + 1 }))
    ],
    categorias: (CATEGORIAS || []).map((c, i) => ({ id: c.id, nombre: c.nombre, orden: i + 1 })),
    configuracion: clonar(CONFIGURACION || {}),
    pedidos: [],
    fotografias: [],
    promociones: [],
    horarios: horarios,
    horariosCierreTemporal: false,
    domicilios: { permiteDomicilio: true, permiteRecogida: true, tarifa: null, tarifaPendiente: true, pedidoMinimo: 0 },
    resenas: [],
    apariencia: { eslogan: '', logo: '', colorPrimario: '#D71920', colorSecundario: '#F97316' }
  };
}

/** Migración desde la versión anterior (BIG-004) sin perder nada. */
function migrar(datos) {
  const base = semilla();
  const salida = Object.assign(base, datos);
  salida.v = VERSION;

  /* Colecciones nuevas: si faltan, se estrenan vacías. */
  ['fotografias', 'promociones', 'resenas', 'pedidos'].forEach(k => {
    if (!Array.isArray(salida[k])) salida[k] = [];
  });
  if (!salida.horarios || typeof salida.horarios !== 'object') salida.horarios = base.horarios;
  DIAS.forEach(d => {
    if (!salida.horarios[d]) salida.horarios[d] = { abre: '', cierra: '', cerrado: false };
  });
  if (typeof salida.horariosCierreTemporal !== 'boolean') salida.horariosCierreTemporal = false;
  if (!salida.domicilios || typeof salida.domicilios !== 'object') salida.domicilios = base.domicilios;
  if (!salida.apariencia || typeof salida.apariencia !== 'object') salida.apariencia = base.apariencia;

  /* Campos nuevos de los productos. */
  salida.productos.forEach((p, i) => {
    if (typeof p.destacado !== 'boolean') p.destacado = false;
    if (!isFinite(Number(p.orden))) p.orden = i + 1;
  });

  return salida;
}

function semillaMigrada() { return migrar(semilla()); }

function almacenDisponible() {
  try {
    const k = '__kz_prueba__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    return true;
  } catch (e) { return false; }
}

/** Lee todo. Si no hay nada o está dañado, devuelve la semilla migrada. */
export function leer() {
  let crudo = null;
  try { crudo = window.localStorage.getItem(CLAVE); } catch (e) { return semillaMigrada(); }
  if (!crudo) return semillaMigrada();

  let datos = null;
  try { datos = JSON.parse(crudo); } catch (e) { datos = null; }

  if (!datos || typeof datos !== 'object' || !Array.isArray(datos.productos) || !Array.isArray(datos.categorias)) {
    try { window.localStorage.removeItem(CLAVE); } catch (e) { }
    return semillaMigrada();
  }

  return migrar(datos);
}

/** Escribe todo. Devuelve false si el almacenamiento falla (cuota, modo privado). */
export function guardar(datos) {
  try {
    window.localStorage.setItem(CLAVE, JSON.stringify(datos));
    return true;
  } catch (e) { return false; }
}

/** Elimina la clave: la próxima lectura vuelve a la semilla. */
export function borrar() {
  try { window.localStorage.removeItem(CLAVE); return true; } catch (e) { return false; }
}

export function hayLocal() { return almacenDisponible(); }

/* ── Acceso por ruta con puntos ──────────────────────────────────────── */
export function get(ruta, datos) {
  const base = datos || leer();
  return String(ruta).split('.').reduce((acc, k) => (acc == null ? undefined : acc[k]), base);
}

export function set(ruta, valor) {
  const datos = leer();
  const partes = String(ruta).split('.');
  let actual = datos;
  for (let i = 0; i < partes.length - 1; i++) {
    const k = partes[i];
    if (actual[k] == null || typeof actual[k] !== 'object') actual[k] = {};
    actual = actual[k];
  }
  actual[partes[partes.length - 1]] = valor;
  return guardar(datos) ? datos : null;
}

/* ── Colecciones ────────────────────────────────────────────────────── */
export function listar(coleccion, datos) {
  const lista = get(coleccion, datos);
  return Array.isArray(lista) ? lista : [];
}

export function nuevoId(prefijo) {
  return (prefijo || 'id') + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

export function alta(coleccion, item) {
  const datos = leer();
  if (!Array.isArray(datos[coleccion])) datos[coleccion] = [];
  const nuevo = Object.assign({ id: nuevoId(coleccion.slice(0, 3)) }, item);
  datos[coleccion].push(nuevo);
  return guardar(datos) ? nuevo : null;
}

export function actualizar(coleccion, id, cambios) {
  const datos = leer();
  const lista = Array.isArray(datos[coleccion]) ? datos[coleccion] : [];
  const item = lista.find(x => x.id === id);
  if (!item) return null;
  Object.assign(item, cambios);
  return guardar(datos) ? item : null;
}

export function eliminar(coleccion, id) {
  const datos = leer();
  if (!Array.isArray(datos[coleccion])) return false;
  datos[coleccion] = datos[coleccion].filter(x => x.id !== id);
  return guardar(datos);
}

/* ── Exportación ────────────────────────────────────────────────────── */
export function exportar(datos) {
  return JSON.stringify(datos || leer(), null, 2);
}
