/* BIG MAIK · capa de datos del panel — FIREBASE RTDB (BIG-005, fase 2)
 *
 * REGLA DEL DIRECTOR, RESPETADA AL PIE DE LA LETRA:
 *   «Se prohíbe terminantemente el "modo dual" con localStorage en el panel.
 *    Firebase es la única fuente de verdad.»
 *
 * Por eso este archivo ya NO usa `localStorage` para nada. `sessionStorage`
 * tampoco: la sesión la lleva Firebase Auth y el permiso lo lleva la
 * credencial `admin` del token.
 *
 * La API pública se conserva igual que en BIG-004.1 (`leer`, `guardar`,
 * `borrar`, `get`, `set`, `listar`, `alta`, `actualizar`, `eliminar`,
 * `exportar`, `nuevoId`), con una diferencia obligada por el transporte: el
 * panel pinta de forma SÍNCRONA sobre una copia en memoria (`CACHE`) que se
 * llena al entrar con `conectar()`. La copia es una caché de lectura; el
 * dueño de los datos es la base. No hay respaldo local que sobreviva a la
 * sesión: si no se puede leer la base, no se entra al panel.
 *
 * Mapa de nodos (coincide con `database.rules.json`, ya desplegado):
 *   bigmaik/publico/productos     lectura pública · escritura admin
 *   bigmaik/publico/categorias    lectura pública · escritura admin
 *   bigmaik/publico/configuracion lectura pública · escritura admin
 *   bigmaik/publico/horarios      lectura pública · escritura admin
 *   bigmaik/privado/**            SOLO admin (borradores y demás)
 *   bigmaik/pedidos               SOLO admin
 *
 * OJO: las reglas dan lectura a cada HIJO de `publico`, no al padre. Por eso
 * se lee y se escribe nodo por nodo y nunca `bigmaik/publico` entero.
 */

import { FIREBASE_CONFIG } from '../assets/js/firebase-config.js';
import { PRODUCTOS, BORRADORES, CATEGORIAS, CONFIGURACION } from '../assets/js/data-seed.js';

export const VERSION = 3;

export const DIAS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];

export const ESTADOS_PEDIDO = ['pendiente', 'confirmado', 'en-preparacion', 'entregado', 'cancelado'];

/* Rutas de la base. Un solo sitio donde se declaran. */
const RUTA = {
  productos: 'bigmaik/publico/productos',
  categorias: 'bigmaik/publico/categorias',
  configuracion: 'bigmaik/publico/configuracion',
  horarios: 'bigmaik/publico/horarios',
  borradores: 'bigmaik/privado/borradores',
  fotografias: 'bigmaik/privado/fotografias',
  promociones: 'bigmaik/privado/promociones',
  resenas: 'bigmaik/privado/resenas',
  domicilios: 'bigmaik/privado/domicilios',
  apariencia: 'bigmaik/privado/apariencia',
  pedidos: 'bigmaik/pedidos'
};

const clonar = (x) => JSON.parse(JSON.stringify(x === undefined ? null : x));

/* ── Estado del módulo ─────────────────────────────────────────────────── */
let M = null;              // módulos del SDK cargados
let CACHE = null;          // copia en memoria de lo que pinta el panel
let ESCRITO = {};          // último JSON enviado por nodo (para no reescribir igual)
let conectado = false;
let usuario = null;
let ultimoError = '';

/* ── Carga perezosa del SDK (solo cuando hace falta) ───────────────────── */
const SDK = 'https://www.gstatic.com/firebasejs/10.13.2/';

async function modulos() {
  if (M) return M;
  const [fa, au, da] = await Promise.all([
    import(SDK + 'firebase-app.js'),
    import(SDK + 'firebase-auth.js'),
    import(SDK + 'firebase-database.js')
  ]);
  const app = fa.getApps().length ? fa.getApp() : fa.initializeApp(FIREBASE_CONFIG);
  M = { fa, au, da, app, auth: au.getAuth(app), db: da.getDatabase(app) };
  return M;
}

/* ── Errores legibles (sin códigos crípticos en la cara del dueño) ─────── */
const MENSAJES = {
  'auth/configuration-not-found': 'Firebase Authentication no está habilitado en el proyecto. Hay que activarlo en la consola (Authentication → Comenzar → Email/Password).',
  'auth/invalid-credential': 'Correo o contraseña incorrectos.',
  'auth/invalid-login-credentials': 'Correo o contraseña incorrectos.',
  'auth/wrong-password': 'Correo o contraseña incorrectos.',
  'auth/user-not-found': 'Correo o contraseña incorrectos.',
  'auth/invalid-email': 'El correo no tiene un formato válido.',
  'auth/too-many-requests': 'Demasiados intentos seguidos. Espera un momento y vuelve a probar.',
  'auth/network-request-failed': 'Sin conexión con Firebase. Revisa internet y vuelve a intentar.',
  'auth/unauthorized-domain': 'Este dominio no está autorizado en Firebase Auth.',
  'PERMISSION_DENIED': 'La base rechazó la operación: la cuenta no tiene el permiso de administrador.'
};

function mensajeDe(e) {
  const codigo = (e && (e.code || e.message)) ? String(e.code || e.message) : '';
  for (const k of Object.keys(MENSAJES)) if (codigo.indexOf(k) !== -1) return MENSAJES[k];
  return 'No se pudo completar la operación. ' + (codigo ? '(' + codigo + ')' : '');
}

export function ultimoMensajeError() { return ultimoError; }

/* ── Forma base del panel (nunca se inventan datos del cliente) ────────── */
function estructuraVacia() {
  const horarios = {};
  DIAS.forEach(d => { horarios[d] = { abre: '', cierra: '', cerrado: false }; });
  return {
    v: VERSION,
    productos: [],
    categorias: [],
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

/** Semilla: SOLO se usa para la acción explícita «restaurar catálogo». */
function semilla() {
  return {
    v: VERSION,
    productos: [
      ...(PRODUCTOS || []).map((p, i) => Object.assign(clonar(p), { borrador: false, destacado: false, orden: i + 1 })),
      ...(BORRADORES || []).map((p, i) => Object.assign(clonar(p), { borrador: true, destacado: false, orden: (PRODUCTOS || []).length + i + 1 }))
    ],
    categorias: (CATEGORIAS || []).map((c, i) => ({ id: c.id, nombre: c.nombre, orden: i + 1 })),
    configuracion: clonar(CONFIGURACION || {}),
    pedidos: [],
    fotografias: [],
    promociones: [],
    horarios: estructuraVacia().horarios,
    horariosCierreTemporal: false,
    domicilios: estructuraVacia().domicilios,
    resenas: [],
    apariencia: estructuraVacia().apariencia
  };
}

/* ── Conversión entre la forma del panel (arrays) y la de RTDB (objetos) ─ */
function aNodo(lista) {
  const salida = {};
  (Array.isArray(lista) ? lista : []).forEach((item, i) => {
    if (!item) return;
    const copia = clonar(item);
    let clave = copia.id;
    if (!clave || typeof clave !== 'string') clave = 'item-' + (i + 1) + '-' + Date.now().toString(36);
    /* RTDB no admite . # $ [ ] / en las claves */
    clave = clave.replace(/[.#$\[\]\/]/g, '-');
    delete copia.id;
    salida[clave] = copia;
  });
  return salida;
}

function aLista(nodo) {
  if (!nodo || typeof nodo !== 'object') return [];
  return Object.entries(nodo).map(([clave, valor]) =>
    Object.assign({ id: clave }, (valor && typeof valor === 'object') ? clonar(valor) : { valor: valor })
  );
}

function normalizarHorarios(nodo) {
  const base = estructuraVacia().horarios;
  const salida = {};
  DIAS.forEach(d => {
    const dia = nodo && nodo[d] ? nodo[d] : null;
    salida[d] = {
      abre: dia && dia.abre ? String(dia.abre) : '',
      cierra: dia && dia.cierra ? String(dia.cierra) : '',
      cerrado: !!(dia && dia.cerrado)
    };
  });
  return Object.assign(base, salida);
}

/* ── Entrada al panel: sesión real + permiso real ─────────────────────── */

/** Inicia sesión con Firebase Auth y exige la credencial `admin: true`. */
export async function entrar(correo, clave) {
  if (!correo || !clave) return { ok: false, mensaje: 'Escribe tu correo y tu contraseña.' };
  let m;
  try { m = await modulos(); }
  catch (e) { return { ok: false, mensaje: 'No se pudo cargar Firebase. Revisa la conexión.' }; }

  try {
    const cred = await m.au.signInWithEmailAndPassword(m.auth, correo.trim(), clave);
    const token = await cred.user.getIdTokenResult(true);
    if (token.claims.admin !== true) {
      await m.au.signOut(m.auth);
      return { ok: false, mensaje: 'Esta cuenta no tiene permiso de administrador para el panel.' };
    }
    usuario = cred.user;
    await conectar();
    return { ok: true, correo: cred.user.email };
  } catch (e) {
    ultimoError = mensajeDe(e);
    return { ok: false, mensaje: ultimoError };
  }
}

/** Sesión ya abierta (al recargar el panel). No pide credenciales. */
export async function sesionActual() {
  let m;
  try { m = await modulos(); } catch (e) { return { ok: false, mensaje: 'No se pudo cargar Firebase.' }; }
  try {
    const u = await new Promise((resolver) => {
      const quitar = m.au.onAuthStateChanged(m.auth, (x) => { quitar(); resolver(x || null); }, () => { resolver(null); });
    });
    if (!u) return { ok: false, mensaje: 'Sin sesión.' };
    const token = await u.getIdTokenResult(true);
    if (token.claims.admin !== true) {
      await m.au.signOut(m.auth);
      return { ok: false, mensaje: 'Esta cuenta no tiene permiso de administrador para el panel.' };
    }
    usuario = u;
    await conectar();
    return { ok: true, correo: u.email };
  } catch (e) {
    ultimoError = mensajeDe(e);
    return { ok: false, mensaje: ultimoError };
  }
}

export async function salir() {
  CACHE = null; ESCRITO = {}; conectado = false; usuario = null;
  if (!M) return;
  try { await M.au.signOut(M.auth); } catch (e) { }
}

export function usuarioActual() { return usuario ? { correo: usuario.email, uid: usuario.uid } : null; }
export function estaConectado() { return conectado; }

/** Lee la base y llena la copia en memoria que pinta el panel. */
export async function conectar() {
  const m = await modulos();
  const da = m.da;

  const leer = async (ruta) => {
    const snap = await da.get(da.ref(m.db, ruta));
    return snap.exists() ? snap.val() : null;
  };

  const [prod, cats, conf, hor, borr, fotos, promos, rese, dom, apari, pedi] = await Promise.all([
    leer(RUTA.productos), leer(RUTA.categorias), leer(RUTA.configuracion), leer(RUTA.horarios),
    leer(RUTA.borradores), leer(RUTA.fotografias), leer(RUTA.promociones), leer(RUTA.resenas),
    leer(RUTA.domicilios), leer(RUTA.apariencia), leer(RUTA.pedidos)
  ]);

  const datos = estructuraVacia();
  const publicados = aLista(prod).map(p => Object.assign(p, { borrador: false }));
  const guardados = aLista(borr).map(p => Object.assign(p, { borrador: true }));
  datos.productos = [...publicados, ...guardados];

  datos.categorias = aLista(cats);
  if (conf && typeof conf === 'object') {
    datos.configuracion = Object.assign(datos.configuracion, clonar(conf));
    datos.horariosCierreTemporal = conf.cierreTemporal === true;
  }
  datos.horarios = normalizarHorarios(hor);
  datos.fotografias = aLista(fotos);
  datos.promociones = aLista(promos);
  datos.resenas = aLista(rese);
  datos.pedidos = aLista(pedi);
  if (dom && typeof dom === 'object') datos.domicilios = Object.assign(datos.domicilios, clonar(dom));
  if (apari && typeof apari === 'object') datos.apariencia = Object.assign(datos.apariencia, clonar(apari));

  CACHE = datos;
  ESCRITO = mapadeNodos(datos);   /* lo que hay en la base AHORA: nada que escribir */
  conectado = true;
  return datos;
}

/** Convierte la forma del panel en el mapa de nodos que se escribiría. */
function mapadeNodos(datos) {
  const publicados = (datos.productos || []).filter(p => p.borrador !== true);
  const borradores = (datos.productos || []).filter(p => p.borrador === true);
  /* El cierre temporal viaja dentro de `configuracion` (nodo público, el menú
     lo necesita); el panel lo maneja aparte por compatibilidad. */
  const configuracion = Object.assign({}, clonar(datos.configuracion || {}), { cierreTemporal: datos.horariosCierreTemporal === true });

  return {
    [RUTA.productos]: aNodo(publicados),
    [RUTA.borradores]: aNodo(borradores),
    [RUTA.categorias]: aNodo(datos.categorias),
    [RUTA.configuracion]: configuracion,
    [RUTA.horarios]: datos.horarios || {},
    [RUTA.fotografias]: aNodo(datos.fotografias),
    [RUTA.promociones]: aNodo(datos.promociones),
    [RUTA.resenas]: aNodo(datos.resenas),
    [RUTA.domicilios]: datos.domicilios || {},
    [RUTA.apariencia]: datos.apariencia || {},
    [RUTA.pedidos]: aNodo(datos.pedidos)
  };
}

/* ── Escritura ─────────────────────────────────────────────────────────── */
let cola = Promise.resolve();
const PENDIENTES = new Set();

function envolver(mapadeNodosCrudo) {
  const salida = {};
  Object.keys(mapadeNodosCrudo).forEach(ruta => { salida[ruta] = JSON.stringify(mapadeNodosCrudo[ruta] || {}); });
  return salida;
}

function escribir(mapadeNodosCrudo) {
  const nuevos = envolver(mapadeNodosCrudo);
  const tareas = [];
  Object.keys(nuevos).forEach(ruta => {
    if (ESCRITO[ruta] === nuevos[ruta]) return;
    PENDIENTES.add(ruta);
    tareas.push({ ruta, json: nuevos[ruta] });
  });
  if (!tareas.length) return;

  cola = cola.then(async () => {
    const m = await modulos();
    for (const tarea of tareas) {
      try {
        await m.da.set(m.da.ref(m.db, tarea.ruta), JSON.parse(tarea.json));
        ESCRITO[tarea.ruta] = tarea.json;
        PENDIENTES.delete(tarea.ruta);
      } catch (e) {
        PENDIENTES.delete(tarea.ruta);
        ultimoError = mensajeDe(e);
        console.error('[Big Maik] no se pudo guardar en', tarea.ruta, e);
        try { document.dispatchEvent(new CustomEvent('bigmaik:error-guardado', { detail: { ruta: tarea.ruta, mensaje: ultimoError } })); } catch (e2) { }
      }
    }
  }).catch((e) => { ultimoError = mensajeDe(e); });
}

/** Escribe TODO en la base (solo los nodos que cambiaron). Devuelve el aceptado. */
export function guardar(datos) {
  if (!datos) return false;
  CACHE = datos;
  if (!conectado) return false;
  const ahora = new Date().toISOString().slice(0, 19).replace('T', ' ');
  CACHE.actualizado = ahora;
  escribir(mapadeNodos(CACHE));
  return true;
}

/** Restaurar catálogo: deja la semilla y la sube a la nube. No borra la base. */
export function borrar() {
  CACHE = semilla();
  if (!conectado) return false;
  escribir(mapadeNodos(CACHE));
  return true;
}

/* Compatibilidad con el panel de BIG-004.1: aquel decía «¿hay almacén local?».
   Ahora significa «¿está conectado a Firebase?», y el panel solo avisa si no. */
export function hayLocal() { return conectado; }

/* ── Acceso por ruta con puntos ──────────────────────────────────────── */
export function leer() {
  return clonar(CACHE || estructuraVacia());
}

export function get(ruta, datos) {
  const base = datos || leer();
  return String(ruta).split('.').reduce((acc, k) => (acc == null ? undefined : acc[k]), base);
}

export function set(ruta, valor) {
  const datos = CACHE || estructuraVacia();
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
