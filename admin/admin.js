/* BIG MAIK · panel de administración — capa de presentación (BIG-006)
 *
 * Aquí SOLO se pinta y se escuchan clics. La persistencia vive en `db.js`,
 * que habla con Firebase RTDB y Firebase Auth, y las fotos viven en
 * Cloudinary (`cloudinary.js`, preset unsigned `menu-digital`).
 *
 * EL ACCESO SIMULADO YA NO EXISTE: no queda ningún atajo, ni `sessionStorage`,
 * ni correo «que valga». Para entrar hacen falta una cuenta real de Firebase
 * Auth y la credencial `admin: true` en su token.
 *
 * 11 módulos: Dashboard · Productos · Categorías · Pedidos · Fotografías ·
 * Promociones · Horarios · Domicilios · Reseñas · Apariencia · Configuración.
 */

import * as db from './db.js';
import { subirFoto, revisarArchivo, kb, MAX_BYTES } from './cloudinary.js';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

const dinero = (valor) => {
  const n = Number(valor);
  if (!isFinite(n) || n <= 0) return '—';
  return '$' + n.toLocaleString('es-CO', { maximumFractionDigits: 0 });
};

const avisar = (texto) => {
  const nodo = $('#aviso-panel');
  if (!nodo) return;
  nodo.textContent = texto;
  nodo.classList.add('visible');
  clearTimeout(avisar._t);
  avisar._t = setTimeout(() => nodo.classList.remove('visible'), 2600);
};

let DATOS = null;
const recargar = () => { DATOS = db.leer(); return DATOS; };

/* Previsualizaciones de fotos y del logo: viven en memoria (objectURL). */
const previsualizaciones = new Map();

/* ── Acceso real (Firebase Auth + credencial admin) ──────────────────── */
function iniciarAcceso() {
  const form = $('#form-acceso');
  if (!form) return;
  const error = $('#acceso-error');
  const boton = form.querySelector('button[type="submit"]');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const correo = (($('#acceso-email') || {}).value || '').trim();
    const clave = (($('#acceso-clave') || {}).value || '');

    if (error) error.textContent = '';
    if (!correo || !clave) {
      if (error) error.textContent = 'Escribe tu correo y tu contraseña.';
      return;
    }

    if (boton) { boton.disabled = true; boton.textContent = 'Comprobando…'; }
    const resultado = await db.entrar(correo, clave);
    if (boton) { boton.disabled = false; boton.textContent = 'Entrar'; }

    if (!resultado.ok) {
      if (error) error.textContent = resultado.mensaje || 'No se pudo entrar.';
      return;
    }
    window.location.href = 'dashboard.html';
  });
}

function cerrarSesion() {
  db.salir().then(() => { window.location.replace('index.html'); })
            .catch(() => { window.location.replace('index.html'); });
}

/* ── Navegación ──────────────────────────────────────────────────────── */
const MODULOS = {
  dashboard: ['Dashboard', 'Resumen del catálogo'],
  productos: ['Productos', 'Crear, editar, ocultar y borrar productos'],
  categorias: ['Categorías', 'Nombre y orden de las categorías del menú'],
  pedidos: ['Pedidos', 'Pedidos recibidos y sus estados'],
  fotografias: ['Fotografías', 'Subir fotos de los productos a Cloudinary'],
  promociones: ['Promociones', 'Descuentos por porcentaje o valor fijo'],
  horarios: ['Horarios', 'Apertura y cierre de cada día'],
  domicilios: ['Domicilios', 'Modalidades, tarifa y pedido mínimo'],
  resenas: ['Reseñas', 'Moderación de reseñas de clientes'],
  apariencia: ['Apariencia', 'Eslogan, logo y colores'],
  configuracion: ['Configuración', 'Datos del negocio, exportar y restaurar']
};

let moduloActual = 'dashboard';

const PINTORES = {
  dashboard: pintarDashboard,
  productos: pintarProductos,
  categorias: pintarCategorias,
  pedidos: pintarPedidos,
  fotografias: pintarFotografias,
  promociones: pintarPromociones,
  horarios: pintarHorarios,
  domicilios: pintarDomicilios,
  resenas: pintarResenas,
  apariencia: pintarApariencia,
  configuracion: pintarConfiguracion
};

function ir(modulo) {
  if (!MODULOS[modulo]) return;
  moduloActual = modulo;
  recargar();

  $$('.modulo').forEach(sec => { sec.hidden = sec.dataset.modulo !== modulo; });
  $$('.menu-lateral [data-ir]').forEach(b => {
    if (b.dataset.ir === modulo) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });

  const t = $('#titulo-modulo');
  const s = $('#subtitulo-modulo');
  if (t) t.textContent = MODULOS[modulo][0];
  if (s) s.textContent = MODULOS[modulo][1];

  cerrarLateral();
  window.scrollTo(0, 0);
  if (PINTORES[modulo]) PINTORES[modulo]();
}

function abrirLateral(abrir) {
  const lateral = $('#lateral');
  const velo = $('#velo');
  const ham = $('#hamburguesa');
  if (!lateral) return;
  const quiero = abrir === undefined ? !lateral.classList.contains('abierto') : !!abrir;
  lateral.classList.toggle('abierto', quiero);
  if (velo) velo.classList.toggle('visible', quiero);
  if (ham) ham.setAttribute('aria-expanded', quiero ? 'true' : 'false');
}
const cerrarLateral = () => abrirLateral(false);

/* ── Helpers de UI ───────────────────────────────────────────────────── */
function boton(texto, clase, alPulsar) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'boton boton--mini ' + clase;
  b.textContent = texto;
  b.addEventListener('click', alPulsar);
  return b;
}

function filaVacia(cols, texto) {
  const fila = document.createElement('tr');
  const td = document.createElement('td');
  td.colSpan = cols;
  td.className = 'vacio';
  td.textContent = texto;
  fila.appendChild(td);
  return fila;
}

const estadoProducto = (p) => db.get('v') && p ? (p.borrador === true ? 'borrador' : (p.disponible === false ? 'oculto' : 'publicado')) : 'publicado';
const ETIQUETA_ESTADO = { publicado: 'Publicado', borrador: 'Borrador', oculto: 'Oculto' };

const nombreCategoria = (id) => {
  const c = (DATOS.categorias || []).find(x => x.id === id);
  return c ? c.nombre : (id || '—');
};

const categoriasOrdenadas = () => [...(DATOS.categorias || [])].sort((a, b) => (Number(a.orden) || 0) - (Number(b.orden) || 0));

/* ── Dashboard ───────────────────────────────────────────────────────── */
function pintarDashboard() {
  const productos = DATOS.productos || [];
  const set = (id, v) => { const n = $(id); if (n) n.textContent = String(v); };

  set('#metrica-total', productos.length);
  set('#metrica-publicados', productos.filter(p => estadoProducto(p) === 'publicado').length);
  set('#metrica-borradores', productos.filter(p => estadoProducto(p) === 'borrador').length);
  set('#metrica-promos', db.listar('promociones', DATOS).filter(p => p.activa === true).length);
  set('#metrica-resenas', db.listar('resenas', DATOS).filter(r => r.estado === 'pendiente').length);
  set('#metrica-fotos', db.listar('fotografias', DATOS).length);

  const cuerpo = $('#cuerpo-dash-categorias');
  if (!cuerpo) return;
  cuerpo.textContent = '';
  const cats = categoriasOrdenadas();
  const cuenta = $('#cuenta-categorias-dash');
  if (cuenta) cuenta.textContent = cats.length + ' categorías';

  cats.forEach(cat => {
    const deEsta = productos.filter(p => p.categoria === cat.id);
    const fila = document.createElement('tr');
    const td1 = document.createElement('td'); td1.textContent = cat.nombre;
    const td2 = document.createElement('td'); td2.className = 'num'; td2.textContent = String(deEsta.length);
    const td3 = document.createElement('td'); td3.className = 'num'; td3.textContent = String(deEsta.filter(p => estadoProducto(p) === 'publicado').length);
    fila.append(td1, td2, td3);
    cuerpo.appendChild(fila);
  });
}

/* ── Productos ───────────────────────────────────────────────────────── */
function productosFiltrados() {
  const texto = (($('#buscar-admin') || {}).value || '').trim().toLowerCase();
  const cat = ($('#filtro-categoria') || {}).value || '';
  const estado = ($('#filtro-estado') || {}).value || '';

  return (DATOS.productos || []).filter(p => {
    if (cat && p.categoria !== cat) return false;
    if (estado && estadoProducto(p) !== estado) return false;
    if (texto && !String(p.nombre || '').toLowerCase().includes(texto)) return false;
    return true;
  }).sort((a, b) => (Number(a.orden) || 0) - (Number(b.orden) || 0));
}

function pintarProductos() {
  const cuerpo = $('#cuerpo-productos');
  if (!cuerpo) return;
  cuerpo.textContent = '';

  const lista = productosFiltrados();
  const cuenta = $('#cuenta-productos');
  if (cuenta) cuenta.textContent = lista.length + ' de ' + (DATOS.productos || []).length + ' productos';

  const selCat = $('#filtro-categoria');
  if (selCat && selCat.options.length <= 1) {
    categoriasOrdenadas().forEach(c => {
      const o = document.createElement('option');
      o.value = c.id; o.textContent = c.nombre;
      selCat.appendChild(o);
    });
  }

  if (!lista.length) { cuerpo.appendChild(filaVacia(7, 'Ningún producto coincide con el filtro.')); return; }

  lista.forEach(p => {
    const estado = estadoProducto(p);
    const fila = document.createElement('tr');
    fila.dataset.id = p.id;

    const tdOrden = document.createElement('td'); tdOrden.className = 'num'; tdOrden.textContent = String(p.orden || '—');
    const tdNombre = document.createElement('td');
    tdNombre.textContent = p.nombre || '(sin nombre)';
    if (p.destacado === true) {
      const marca = document.createElement('span');
      marca.className = 'pastilla pastilla--destacado';
      marca.textContent = 'Destacado';
      tdNombre.appendChild(document.createTextNode(' '));
      tdNombre.appendChild(marca);
    }
    const tdCat = document.createElement('td'); tdCat.textContent = nombreCategoria(p.categoria);
    const tdPrecio = document.createElement('td'); tdPrecio.className = 'num'; tdPrecio.textContent = dinero(p.precio);
    const tdAntes = document.createElement('td'); tdAntes.className = 'num'; tdAntes.textContent = p.precioAnterior ? dinero(p.precioAnterior) : '—';
    const tdEstado = document.createElement('td');
    const pastilla = document.createElement('span');
    pastilla.className = 'pastilla pastilla--' + estado;
    pastilla.textContent = ETIQUETA_ESTADO[estado];
    tdEstado.appendChild(pastilla);

    const tdAcc = document.createElement('td');
    tdAcc.className = 'acciones';
    tdAcc.appendChild(boton('Editar', 'boton--principal', () => abrirFormulario(p.id)));
    tdAcc.appendChild(boton(estado === 'publicado' ? 'Ocultar' : 'Mostrar', 'boton--fantasma', () => alternarVisible(p.id)));
    tdAcc.appendChild(boton('Borrar', 'boton--rojo', () => borrarProducto(p.id)));

    fila.append(tdOrden, tdNombre, tdCat, tdPrecio, tdAntes, tdEstado, tdAcc);
    cuerpo.appendChild(fila);
  });
}

const buscarProducto = (id) => (DATOS.productos || []).find(p => p.id === id) || null;

function alternarVisible(id) {
  const p = buscarProducto(id);
  if (!p) return;
  const antes = estadoProducto(p);
  p.disponible = antes !== 'publicado';
  if (antes !== 'publicado') p.borrador = false;
  if (db.guardar(DATOS)) {
    avisar((antes === 'publicado' ? 'Ocultado: ' : 'Publicado: ') + p.nombre);
    recargar(); pintarProductos(); pintarDashboard();
  }
}

function borrarProducto(id) {
  const p = buscarProducto(id);
  if (!p) return;
  if (!window.confirm('¿Borrar «' + (p.nombre || id) + '»? No se puede deshacer.')) return;
  DATOS.productos = DATOS.productos.filter(x => x.id !== id);
  if (db.guardar(DATOS)) {
    avisar('Producto borrado: ' + p.nombre);
    recargar(); pintarProductos(); pintarDashboard();
  }
}

/* ── Formulario de producto ──────────────────────────────────────────── */
let editandoId = null;

function abrirFormulario(id) {
  editandoId = id || null;
  const modal = $('#modal-producto');
  const err = $('#producto-error');
  if (err) err.textContent = '';

  const sel = $('#producto-categoria');
  if (sel) {
    sel.textContent = '';
    categoriasOrdenadas().forEach(c => {
      const o = document.createElement('option');
      o.value = c.id; o.textContent = c.nombre;
      sel.appendChild(o);
    });
  }

  const p = id ? buscarProducto(id) : null;
  if ($('#modal-titulo')) $('#modal-titulo').textContent = p ? 'Editar producto' : 'Nuevo producto';

  const poner = (s, v) => { const n = $(s); if (n) n.value = v === undefined || v === null ? '' : v; };
  poner('#producto-id', p ? p.id : '');
  poner('#producto-nombre', p ? p.nombre : '');
  poner('#producto-categoria', p ? p.categoria : (categoriasOrdenadas()[0] || {}).id);
  poner('#producto-precio', p ? p.precio : '');
  poner('#producto-precio-anterior', p && p.precioAnterior ? p.precioAnterior : '');
  poner('#producto-orden', p ? (p.orden || '') : (DATOS.productos || []).length + 1);
  poner('#producto-descripcion', p ? p.descripcion : '');
  poner('#producto-imagen', p ? p.imagen : '');
  if ($('#producto-publicar')) $('#producto-publicar').checked = p ? estadoProducto(p) === 'publicado' : true;
  if ($('#producto-destacado')) $('#producto-destacado').checked = p ? p.destacado === true : false;

  if (modal) { modal.hidden = false; modal.classList.add('abierto'); }
  if ($('#producto-nombre')) $('#producto-nombre').focus();
}

function cerrarFormulario() {
  const modal = $('#modal-producto');
  if (modal) { modal.classList.remove('abierto'); modal.hidden = true; }
  editandoId = null;
}

function slug(texto, idActual) {
  const base = String(texto || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'producto';
  let id = base, n = 2;
  while ((DATOS.productos || []).some(p => p.id === id) && id !== idActual) { id = base + '-' + n++; }
  return id;
}

function guardarProducto(evento) {
  if (evento) evento.preventDefault();
  const err = $('#producto-error');
  const fallo = (t) => { if (err) err.textContent = t; };
  if (err) err.textContent = '';

  const nombre = (($('#producto-nombre') || {}).value || '').trim();
  const categoria = (($('#producto-categoria') || {}).value || '').trim();
  const precio = Number((($('#producto-precio') || {}).value || '').trim());
  const anteriorCrudo = (($('#producto-precio-anterior') || {}).value || '').trim();
  const orden = Number((($('#producto-orden') || {}).value || '').trim());
  const descripcion = (($('#producto-descripcion') || {}).value || '').trim();
  const imagen = (($('#producto-imagen') || {}).value || '').trim();
  const publicar = !!$('#producto-publicar') && $('#producto-publicar').checked;
  const destacado = !!$('#producto-destacado') && $('#producto-destacado').checked;

  if (nombre.length < 2) return fallo('El nombre necesita al menos 2 caracteres.');
  if (!categoria) return fallo('Elige una categoría.');
  if (!isFinite(precio) || precio <= 0 || Math.round(precio) !== precio) return fallo('El precio debe ser un número entero mayor que 0 (sin puntos ni símbolos).');

  let anterior = null;
  if (anteriorCrudo !== '') {
    anterior = Number(anteriorCrudo);
    if (!isFinite(anterior) || anterior <= precio) return fallo('El precio anterior debe ser mayor que el precio actual (o déjalo vacío).');
  }

  const datos = Object.assign({}, {
    nombre, categoria, precio, precioAnterior: anterior,
    orden: isFinite(orden) && orden > 0 ? Math.round(orden) : (DATOS.productos || []).length + 1,
    descripcion, imagen, disponible: publicar, destacado
  });

  const existente = editandoId ? buscarProducto(editandoId) : null;
  if (existente) {
    Object.assign(existente, datos);
    if (publicar) existente.borrador = false;
  } else {
    datos.id = slug(nombre, null);
    datos.borrador = false;
    (DATOS.productos = DATOS.productos || []).push(datos);
  }

  if (db.guardar(DATOS)) {
    avisar(existente ? 'Producto actualizado: ' + nombre : 'Producto creado: ' + nombre);
    cerrarFormulario(); recargar(); pintarProductos(); pintarDashboard();
  }
}

/* ── Categorías ──────────────────────────────────────────────────────── */
let categoriasEnEdicion = [];

function pintarCategorias() {
  const cuerpo = $('#cuerpo-categorias');
  if (!cuerpo) return;
  cuerpo.textContent = '';
  categoriasEnEdicion = categoriasOrdenadas().map(c => ({ id: c.id, nombre: c.nombre, orden: Number(c.orden) || 0 }));

  if ($('#cuenta-categorias')) $('#cuenta-categorias').textContent = categoriasEnEdicion.length + ' categorías';
  if ($('#estado-categorias')) $('#estado-categorias').textContent = '';

  categoriasEnEdicion.forEach((cat, i) => {
    const fila = document.createElement('tr');
    fila.dataset.id = cat.id;

    const tdN = document.createElement('td');
    const input = document.createElement('input');
    input.type = 'text'; input.value = cat.nombre; input.maxLength = 60;
    input.dataset.campo = 'nombre';
    input.setAttribute('aria-label', 'Nombre de la categoría');
    input.addEventListener('input', () => { cat.nombre = input.value; });
    tdN.appendChild(input);

    const tdO = document.createElement('td');
    tdO.style.width = '100px';
    const num = document.createElement('input');
    num.type = 'number'; num.min = '1'; num.step = '1';
    num.value = String(cat.orden || i + 1); num.dataset.campo = 'orden';
    num.setAttribute('aria-label', 'Orden de la categoría');
    num.style.width = '80px';
    num.addEventListener('input', () => { cat.orden = Number(num.value) || 0; });
    tdO.appendChild(num);

    const tdC = document.createElement('td');
    tdC.className = 'num';
    tdC.textContent = String((DATOS.productos || []).filter(p => p.categoria === cat.id).length);

    const tdA = document.createElement('td');
    tdA.className = 'acciones';
    tdA.appendChild(boton('Borrar', 'boton--rojo', () => borrarCategoria(cat.id)));

    fila.append(tdN, tdO, tdC, tdA);
    cuerpo.appendChild(fila);
  });
}

function guardarCategorias() {
  const estado = $('#estado-categorias');
  const vistos = new Set();
  for (const c of categoriasEnEdicion) {
    const nombre = String(c.nombre || '').trim();
    if (nombre.length < 2) { if (estado) estado.textContent = 'Cada categoría necesita un nombre de al menos 2 caracteres.'; return; }
    const clave = nombre.toLowerCase();
    if (vistos.has(clave)) { if (estado) estado.textContent = 'Hay dos categorías con el mismo nombre: «' + nombre + '».'; return; }
    vistos.add(clave);
    c.nombre = nombre;
    c.orden = Number(c.orden) || 0;
  }
  DATOS.categorias = categoriasEnEdicion.map(c => ({ id: c.id, nombre: c.nombre, orden: c.orden }));
  if (db.guardar(DATOS)) {
    avisar('Categorías guardadas.');
    recargar(); pintarCategorias(); pintarDashboard(); pintarProductos();
  }
}

function nuevaCategoria() {
  categoriasEnEdicion.push({ id: db.nuevoId('cat'), nombre: 'Nueva categoría', orden: categoriasEnEdicion.length + 1 });
  DATOS.categorias = categoriasEnEdicion.map(c => ({ id: c.id, nombre: c.nombre, orden: c.orden }));
  db.guardar(DATOS);
  recargar(); pintarCategorias();
  avisar('Categoría añadida: ponle nombre y guarda.');
}

function borrarCategoria(id) {
  const enUso = (DATOS.productos || []).filter(p => p.categoria === id).length;
  const cat = (DATOS.categorias || []).find(c => c.id === id);
  const nombre = cat ? cat.nombre : id;
  if (enUso > 0) { avisar('No se puede borrar «' + nombre + '»: tiene ' + enUso + ' producto(s).'); return; }
  if (!window.confirm('¿Borrar la categoría «' + nombre + '»?')) return;
  DATOS.categorias = (DATOS.categorias || []).filter(c => c.id !== id);
  if (db.guardar(DATOS)) { avisar('Categoría borrada: ' + nombre); recargar(); pintarCategorias(); pintarDashboard(); }
}

/* ── Pedidos ─────────────────────────────────────────────────────────── */
const ETIQUETA_PEDIDO = { pendiente: 'Pendiente', confirmado: 'Confirmado', 'en-preparacion': 'En preparación', entregado: 'Entregado', cancelado: 'Cancelado' };
const CLASE_PEDIDO = { pendiente: 'pendiente', confirmado: 'confirmado', 'en-preparacion': 'preparacion', entregado: 'entregado', cancelado: 'cancelado' };

function pintarPedidos() {
  const cuerpo = $('#cuerpo-pedidos');
  const vacio = $('#vacio-pedidos');
  const pedidos = db.listar('pedidos', DATOS);

  if (cuerpo) {
    cuerpo.textContent = '';
    pedidos.forEach(pd => {
      const fila = document.createElement('tr');
      [pd.fecha || '—', pd.cliente || '—', pd.modalidad || '—', dinero(pd.total)].forEach(v => {
        const td = document.createElement('td'); td.textContent = v; fila.appendChild(td);
      });
      const tdEstado = document.createElement('td');
      const pastilla = document.createElement('span');
      const est = ETIQUETA_PEDIDO[pd.estado] ? pd.estado : 'pendiente';
      pastilla.className = 'pastilla pastilla--' + CLASE_PEDIDO[est];
      pastilla.textContent = ETIQUETA_PEDIDO[est];
      tdEstado.appendChild(pastilla);

      const tdAcc = document.createElement('td');
      tdAcc.className = 'acciones';
      tdAcc.appendChild(boton('Avanzar estado', 'boton--fantasma', () => avanzarPedido(pd.id)));

      fila.append(tdEstado, tdAcc);
      cuerpo.appendChild(fila);
    });
  }
  if (vacio) vacio.hidden = pedidos.length > 0;
  if ($('#cuenta-pedidos')) $('#cuenta-pedidos').textContent = pedidos.length ? pedidos.length + ' pedidos' : 'sin pedidos';
}

function avanzarPedido(id) {
  const pedido = db.listar('pedidos', DATOS).find(x => x.id === id);
  if (!pedido) return;
  const i = db.ESTADOS_PEDIDO.indexOf(pedido.estado);
  const siguiente = db.ESTADOS_PEDIDO[Math.min(db.ESTADOS_PEDIDO.length - 1, (i < 0 ? 0 : i + 1))];
  db.actualizar('pedidos', id, { estado: siguiente });
  recargar(); pintarPedidos(); pintarDashboard();
  avisar('Pedido actualizado: ' + (ETIQUETA_PEDIDO[siguiente] || siguiente));
}

/* ── Fotografías ─────────────────────────────────────────────────────── */
function pintarFotografias() {
  const galeria = $('#galeria-fotos');
  const vacio = $('#vacio-fotos');
  const fotos = db.listar('fotografias', DATOS);

  const sel = $('#foto-producto');
  if (sel) {
    const actual = sel.value;
    sel.textContent = '';
    const sin = document.createElement('option');
    sin.value = ''; sin.textContent = 'Sin asignar';
    sel.appendChild(sin);
    (DATOS.productos || []).slice().sort((a, b) => (a.orden || 0) - (b.orden || 0)).forEach(p => {
      const o = document.createElement('option');
      o.value = p.id; o.textContent = p.nombre;
      sel.appendChild(o);
    });
    sel.value = actual || '';
  }

  if ($('#cuenta-fotos')) $('#cuenta-fotos').textContent = fotos.length + ' fotografía(s)';
  if (!galeria) return;
  galeria.textContent = '';
  if (vacio) vacio.hidden = fotos.length > 0;
  if (!fotos.length) return;

  fotos.forEach(foto => {
    const card = document.createElement('article');
    card.className = 'foto';
    card.dataset.id = foto.id;

    const marco = document.createElement('div');
    marco.className = 'foto__marco';
    /* Si la foto está en Cloudinary se muestra la URL real; la copia en memoria
       solo sirve para verla al instante después de subirla. */
    const url = foto.urlOptimizada || foto.url || previsualizaciones.get(foto.id);
    if (url) {
      const img = document.createElement('img');
      img.src = url; img.alt = foto.nombre || 'Fotografía';
      img.loading = 'lazy';
      marco.appendChild(img);
    } else {
      const sin = document.createElement('span');
      sin.className = 'foto__sin';
      sin.textContent = 'Sin imagen';
      marco.appendChild(sin);
    }
    card.appendChild(marco);

    const pie = document.createElement('div');
    pie.className = 'foto__pie';
    const nombre = document.createElement('strong');
    nombre.textContent = foto.nombre || 'imagen';
    const detalle = document.createElement('span');
    detalle.className = 'foto__detalle';
    detalle.textContent = (foto.productoId ? nombreCategoria(buscarProducto(foto.productoId) ? buscarProducto(foto.productoId).categoria : '') + ' · ' : '') + (foto.tamano ? Math.round(foto.tamano / 1024) + ' KB' : '');
    pie.append(nombre, detalle);
    card.appendChild(pie);

    const acciones = document.createElement('div');
    acciones.className = 'foto__acciones';

    const reemplazar = document.createElement('label');
    reemplazar.className = 'boton boton--mini boton--fantasma';
    reemplazar.textContent = 'Reemplazar';
    const input = document.createElement('input');
    input.type = 'file'; input.accept = 'image/*'; input.hidden = true;
    input.addEventListener('change', async () => {
      const archivo = input.files && input.files[0];
      if (!archivo) return;
      const problema = revisarArchivo(archivo);
      if (problema) { avisar(problema); input.value = ''; return; }
      avisar('Reemplazando ' + archivo.name + '…');
      const subida = await subirFoto(archivo, { carpeta: 'bigmaik/productos' });
      if (!subida.ok) { avisar(subida.mensaje); input.value = ''; return; }
      db.actualizar('fotografias', foto.id, {
        nombre: archivo.name, tamano: subida.bytes, tipo: archivo.type,
        subida: true, url: subida.url, urlOptimizada: subida.urlOptimizada,
        publicId: subida.publicId, formato: subida.formato, ancho: subida.ancho, alto: subida.alto
      });
      /* Si la foto estaba asignada a un producto, el producto apunta a la nueva. */
      if (foto.productoId) db.actualizar('productos', foto.productoId, { imagen: subida.urlOptimizada, imagenOriginal: subida.url });
      const vieja = previsualizaciones.get(foto.id);
      if (vieja) URL.revokeObjectURL(vieja);
      previsualizaciones.set(foto.id, subida.urlOptimizada || subida.url);
      recargar(); pintarFotografias(); pintarProductos();
      avisar('Foto reemplazada en Cloudinary (' + kb(subida.bytes) + ').');
    });
    reemplazar.appendChild(input);
    acciones.appendChild(reemplazar);
    acciones.appendChild(boton('Eliminar', 'boton--rojo', () => eliminarFoto(foto.id)));

    card.appendChild(acciones);
    galeria.appendChild(card);
  });
}

function anadirFoto(evento) {
  if (evento) evento.preventDefault();
  const input = $('#foto-archivo');
  const archivo = input && input.files && input.files[0];
  if (!archivo) { avisar('Selecciona una imagen primero.'); return; }

  /* Límites reales del preset (medidos): 10 MB y PNG/JPG/WEBP/SVG. */
  const problema = revisarArchivo(archivo);
  if (problema) { avisar(problema); return; }

  const productoId = (($('#foto-producto') || {}).value || '') || null;
  subirYGuardarFoto(archivo, productoId, input);
}

/** Sube la imagen a Cloudinary y, si la nube la acepta, guarda la URL en RTDB. */
async function subirYGuardarFoto(archivo, productoId, input) {
  const boton = $('#form-foto button[type="submit"]');
  if (boton) boton.disabled = true;
  avisar('Subiendo ' + archivo.name + ' (' + kb(archivo.size) + ')…');

  const subida = await subirFoto(archivo, {
    carpeta: 'bigmaik/productos',
    onProgreso: (pct) => avisar('Subiendo ' + archivo.name + '… ' + pct + '%')
  });

  if (boton) boton.disabled = false;

  if (!subida.ok) { avisar(subida.mensaje); return; }

  /* La foto queda registrada con su URL real: se acabó la vista previa local. */
  const nueva = db.alta('fotografias', {
    nombre: archivo.name,
    tamano: archivo.size,
    tipo: archivo.type,
    productoId: productoId,
    subida: true,
    url: subida.url,
    urlOptimizada: subida.urlOptimizada,
    publicId: subida.publicId,
    formato: subida.formato,
    ancho: subida.ancho,
    alto: subida.alto
  });

  if (!nueva) { avisar('La foto se subió a Cloudinary pero no se pudo registrar en la base.'); return; }

  /* Si se eligió un producto, su campo `imagen` pasa a ser esta URL. */
  let asignada = false;
  if (productoId && (DATOS.productos || []).some(p => p.id === productoId)) {
    asignada = !!db.actualizar('productos', productoId, {
      imagen: subida.urlOptimizada,
      imagenOriginal: subida.url
    });
  }

  /* Copia en memoria para que la galería se vea al instante. */
  previsualizaciones.set(nueva.id, subida.urlOptimizada || subida.url);
  if (input) input.value = '';
  recargar(); pintarFotografias(); pintarDashboard();
  if (asignada) pintarProductos();

  const medida = (subida.ancho && subida.alto ? subida.ancho + '×' + subida.alto + ' · ' : '') + kb(subida.bytes);
  avisar(asignada
    ? 'Foto subida (' + medida + ') y asignada al producto.'
    : 'Foto subida (' + medida + '). Elígela en un producto para publicarla.');
}

function eliminarFoto(id) {
  const previa = previsualizaciones.get(id);
  if (previa) { URL.revokeObjectURL(previa); previsualizaciones.delete(id); }
  if (db.eliminar('fotografias', id)) { recargar(); pintarFotografias(); pintarDashboard(); avisar('Fotografía eliminada.'); }
}

/* ── Promociones ─────────────────────────────────────────────────────── */
function pintarPromociones() {
  const cuerpo = $('#cuerpo-promos');
  const vacio = $('#vacio-promos');
  const promos = db.listar('promociones', DATOS);

  if ($('#cuenta-promos')) $('#cuenta-promos').textContent = promos.length + ' promoción(es) · ' + promos.filter(p => p.activa).length + ' activa(s)';
  if (!cuerpo) return;
  cuerpo.textContent = '';
  if (vacio) vacio.hidden = promos.length > 0;
  if (!promos.length) return;

  promos.forEach(pr => {
    const fila = document.createElement('tr');
    fila.dataset.id = pr.id;

    const tdN = document.createElement('td'); tdN.textContent = pr.nombre || '—';
    const tdD = document.createElement('td');
    tdD.className = 'num';
    tdD.textContent = pr.tipo === 'porcentaje' ? (pr.valor + ' %') : dinero(pr.valor);
    const tdM = document.createElement('td'); tdM.className = 'num'; tdM.textContent = pr.minimo ? dinero(pr.minimo) : '—';
    const tdV = document.createElement('td');
    tdV.textContent = (pr.desde || '—') + ' → ' + (pr.hasta || '—');
    const tdE = document.createElement('td');
    const p = document.createElement('span');
    p.className = 'pastilla ' + (pr.activa ? 'pastilla--publicado' : 'pastilla--oculto');
    p.textContent = pr.activa ? 'Activa' : 'Inactiva';
    tdE.appendChild(p);

    const tdA = document.createElement('td');
    tdA.className = 'acciones';
    tdA.appendChild(boton('Editar', 'boton--principal', () => cargarPromoEnFormulario(pr.id)));
    tdA.appendChild(boton(pr.activa ? 'Desactivar' : 'Activar', 'boton--fantasma', () => alternarPromo(pr.id)));
    tdA.appendChild(boton('Borrar', 'boton--rojo', () => borrarPromo(pr.id)));

    fila.append(tdN, tdD, tdM, tdV, tdE, tdA);
    cuerpo.appendChild(fila);
  });
}

function cargarPromoEnFormulario(id) {
  const pr = db.listar('promociones', DATOS).find(x => x.id === id);
  if (!pr) return;
  const poner = (s, v) => { const n = $(s); if (n) n.value = v === undefined || v === null ? '' : v; };
  poner('#promo-id', pr.id);
  poner('#promo-nombre', pr.nombre);
  poner('#promo-tipo', pr.tipo || 'porcentaje');
  poner('#promo-valor', pr.valor);
  poner('#promo-minimo', pr.minimo || 0);
  poner('#promo-desde', pr.desde);
  poner('#promo-hasta', pr.hasta);
  if ($('#promo-activa')) $('#promo-activa').checked = pr.activa === true;
  if ($('#promo-guardar')) $('#promo-guardar').textContent = 'Actualizar promoción';
  if ($('#promo-cancelar')) $('#promo-cancelar').hidden = false;
  if ($('#promo-nombre')) $('#promo-nombre').focus();
}

function limpiarFormPromo() {
  ['#promo-id', '#promo-nombre', '#promo-valor', '#promo-desde', '#promo-hasta'].forEach(s => { const n = $(s); if (n) n.value = ''; });
  if ($('#promo-minimo')) $('#promo-minimo').value = '0';
  if ($('#promo-tipo')) $('#promo-tipo').value = 'porcentaje';
  if ($('#promo-activa')) $('#promo-activa').checked = false;
  if ($('#promo-error')) $('#promo-error').textContent = '';
  if ($('#promo-guardar')) $('#promo-guardar').textContent = 'Guardar promoción';
  if ($('#promo-cancelar')) $('#promo-cancelar').hidden = true;
}

function guardarPromo(evento) {
  if (evento) evento.preventDefault();
  const err = $('#promo-error');
  const fallo = (t) => { if (err) err.textContent = t; };
  if (err) err.textContent = '';

  const id = (($('#promo-id') || {}).value || '').trim();
  const nombre = (($('#promo-nombre') || {}).value || '').trim();
  const tipo = (($('#promo-tipo') || {}).value || 'porcentaje');
  const valor = Number((($('#promo-valor') || {}).value || '').trim());
  const minimo = Number((($('#promo-minimo') || {}).value || '0').trim()) || 0;
  const desde = (($('#promo-desde') || {}).value || '').trim();
  const hasta = (($('#promo-hasta') || {}).value || '').trim();
  const activa = !!$('#promo-activa') && $('#promo-activa').checked;

  if (nombre.length < 2) return fallo('Ponle un nombre a la promoción.');
  if (!isFinite(valor) || valor <= 0) return fallo('El valor del descuento debe ser mayor que 0.');
  if (tipo === 'porcentaje' && valor > 100) return fallo('Un porcentaje no puede superar 100.');
  if (desde && hasta && hasta < desde) return fallo('La fecha «hasta» no puede ser anterior a «desde».');

  const datos = { nombre, tipo, valor: Math.round(valor), minimo: Math.round(minimo), desde, hasta, activa };
  if (id) db.actualizar('promociones', id, datos);
  else db.alta('promociones', datos);

  limpiarFormPromo();
  recargar(); pintarPromociones(); pintarDashboard();
  avisar(id ? 'Promoción actualizada.' : 'Promoción creada.');
}

function alternarPromo(id) {
  const pr = db.listar('promociones', DATOS).find(x => x.id === id);
  if (!pr) return;
  db.actualizar('promociones', id, { activa: !pr.activa });
  recargar(); pintarPromociones(); pintarDashboard();
  avisar(pr.activa ? 'Promoción desactivada.' : 'Promoción activada.');
}

function borrarPromo(id) {
  if (!window.confirm('¿Borrar esta promoción?')) return;
  db.eliminar('promociones', id);
  recargar(); pintarPromociones(); pintarDashboard();
  avisar('Promoción borrada.');
}

/* ── Horarios ────────────────────────────────────────────────────────── */
function pintarHorarios() {
  const cuerpo = $('#cuerpo-horarios');
  if (!cuerpo) return;
  cuerpo.textContent = '';
  const horarios = DATOS.horarios || {};
  const nombres = { lunes: 'Lunes', martes: 'Martes', miercoles: 'Miércoles', jueves: 'Jueves', viernes: 'Viernes', sabado: 'Sábado', domingo: 'Domingo' };

  if ($('#horario-cierre-temporal')) $('#horario-cierre-temporal').checked = DATOS.horariosCierreTemporal === true;
  if ($('#estado-horarios')) $('#estado-horarios').textContent = '';
  if ($('#cuenta-horarios')) $('#cuenta-horarios').textContent = DATOS.horariosCierreTemporal ? 'cierre temporal activo' : '7 días';

  db.DIAS.forEach(dia => {
    const h = horarios[dia] || { abre: '', cierra: '', cerrado: false };
    const fila = document.createElement('tr');
    fila.dataset.dia = dia;

    const tdD = document.createElement('td'); tdD.textContent = nombres[dia];

    const tdA = document.createElement('td');
    const abre = document.createElement('input');
    abre.type = 'time'; abre.value = h.abre || ''; abre.dataset.campo = 'abre';
    abre.setAttribute('aria-label', 'Hora de apertura del ' + nombres[dia]);
    tdA.appendChild(abre);

    const tdC = document.createElement('td');
    const cierra = document.createElement('input');
    cierra.type = 'time'; cierra.value = h.cierra || ''; cierra.dataset.campo = 'cierra';
    cierra.setAttribute('aria-label', 'Hora de cierre del ' + nombres[dia]);
    tdC.appendChild(cierra);

    const tdJ = document.createElement('td');
    const jornada = document.createElement('span');
    jornada.className = 'pastilla pastilla--oculto';
    jornada.dataset.campo = 'jornada';
    tdJ.appendChild(jornada);

    const tdCerrado = document.createElement('td');
    const chk = document.createElement('input');
    chk.type = 'checkbox'; chk.checked = h.cerrado === true; chk.dataset.campo = 'cerrado';
    chk.setAttribute('aria-label', 'Cerrado el ' + nombres[dia]);
    tdCerrado.appendChild(chk);

    const actualizarJornada = () => {
      const nocturna = abre.value && cierra.value && cierra.value <= abre.value;
      jornada.textContent = !abre.value || !cierra.value ? 'Sin configurar' : (nocturna ? 'Nocturna' : 'Diurna');
      jornada.className = 'pastilla ' + (!abre.value || !cierra.value ? 'pastilla--oculto' : (nocturna ? 'pastilla--borrador' : 'pastilla--publicado'));
      jornada.dataset.nocturna = nocturna ? 'true' : 'false';
    };
    abre.addEventListener('input', actualizarJornada);
    cierra.addEventListener('input', actualizarJornada);
    actualizarJornada();

    fila.append(tdD, tdA, tdC, tdJ, tdCerrado);
    cuerpo.appendChild(fila);
  });
}

function guardarHorarios() {
  const filas = $$('#cuerpo-horarios tr');
  const horarios = {};
  for (const fila of filas) {
    const dia = fila.dataset.dia;
    const abre = fila.querySelector('[data-campo="abre"]').value;
    const cierra = fila.querySelector('[data-campo="cierra"]').value;
    const cerrado = fila.querySelector('[data-campo="cerrado"]').checked;
    if ((abre && !cierra) || (!abre && cierra)) {
      if ($('#estado-horarios')) $('#estado-horarios').textContent = 'Revisa ' + dia + ': hacen falta apertura y cierre (o ninguno de los dos).';
      return;
    }
    horarios[dia] = { abre, cierra, cerrado };
  }
  DATOS.horarios = horarios;
  DATOS.horariosCierreTemporal = !!$('#horario-cierre-temporal') && $('#horario-cierre-temporal').checked;
  if (db.guardar(DATOS)) {
    recargar(); pintarHorarios();
    avisar('Horarios guardados.');
  }
}

/* ── Domicilios ──────────────────────────────────────────────────────── */
function pintarDomicilios() {
  const d = DATOS.domicilios || {};
  const marcar = (s, v) => { const n = $(s); if (n) n.checked = v === true; };
  const poner = (s, v) => { const n = $(s); if (n) n.value = v === null || v === undefined ? '' : v; };

  marcar('#domicilio-permite', d.permiteDomicilio !== false);
  marcar('#domicilio-recogida', d.permiteRecogida !== false);
  marcar('#domicilio-pendiente', d.tarifaPendiente !== false);
  poner('#domicilio-tarifa', d.tarifa);
  poner('#domicilio-minimo', d.pedidoMinimo || 0);

  const tarifa = $('#domicilio-tarifa');
  if (tarifa) tarifa.disabled = d.tarifaPendiente !== false;
  if ($('#cuenta-domicilios')) $('#cuenta-domicilios').textContent = d.tarifaPendiente === false ? 'tarifa definida' : 'tarifa pendiente';
  if ($('#estado-domicilios')) $('#estado-domicilios').textContent = '';
  if ($('#domicilio-error')) $('#domicilio-error').textContent = '';
}

function guardarDomicilios(evento) {
  if (evento) evento.preventDefault();
  const err = $('#domicilio-error');
  const fallo = (t) => { if (err) err.textContent = t; };
  if (err) err.textContent = '';

  const permiteDomicilio = !!$('#domicilio-permite') && $('#domicilio-permite').checked;
  const permiteRecogida = !!$('#domicilio-recogida') && $('#domicilio-recogida').checked;
  const tarifaPendiente = !!$('#domicilio-pendiente') && $('#domicilio-pendiente').checked;
  const tarifaCruda = (($('#domicilio-tarifa') || {}).value || '').trim();
  const minimo = Number((($('#domicilio-minimo') || {}).value || '0').trim()) || 0;

  if (!permiteDomicilio && !permiteRecogida) return fallo('Debe estar permitida al menos una modalidad (domicilio o recogida).');

  let tarifa = null;
  if (!tarifaPendiente) {
    tarifa = Number(tarifaCruda);
    if (!isFinite(tarifa) || tarifa < 0 || tarifaCruda === '') return fallo('Escribe la tarifa de envío o marca «pendiente por confirmar».');
    tarifa = Math.round(tarifa);
  }

  DATOS.domicilios = { permiteDomicilio, permiteRecogida, tarifa, tarifaPendiente, pedidoMinimo: Math.round(minimo) };
  if (db.guardar(DATOS)) {
    recargar(); pintarDomicilios();
    avisar('Configuración de domicilios guardada.');
  }
}

/* ── Reseñas ─────────────────────────────────────────────────────────── */
function pintarResenas() {
  const cuerpo = $('#cuerpo-resenas');
  const vacio = $('#vacio-resenas');
  const resenas = db.listar('resenas', DATOS);

  if ($('#cuenta-resenas')) $('#cuenta-resenas').textContent = resenas.length + ' reseña(s) · ' + resenas.filter(r => r.estado === 'pendiente').length + ' pendiente(s)';
  if (!cuerpo) return;
  cuerpo.textContent = '';
  if (vacio) vacio.hidden = resenas.length > 0;
  if (!resenas.length) return;

  resenas.forEach(r => {
    const fila = document.createElement('tr');
    fila.dataset.id = r.id;

    const tdC = document.createElement('td'); tdC.textContent = r.cliente || '—';
    const tdT = document.createElement('td'); tdT.textContent = r.texto || '—';
    const tdF = document.createElement('td'); tdF.textContent = r.fecha || '—';
    const tdE = document.createElement('td');
    const p = document.createElement('span');
    const estado = r.estado || 'pendiente';
    p.className = 'pastilla ' + (estado === 'aprobada' ? 'pastilla--publicado' : (estado === 'oculta' ? 'pastilla--oculto' : 'pastilla--borrador'));
    p.textContent = estado === 'aprobada' ? 'Aprobada' : (estado === 'oculta' ? 'Oculta' : 'Pendiente');
    tdE.appendChild(p);

    const tdA = document.createElement('td');
    tdA.className = 'acciones';
    tdA.appendChild(boton('Aprobar', 'boton--principal', () => moderarResena(r.id, 'aprobada')));
    tdA.appendChild(boton('Ocultar', 'boton--fantasma', () => moderarResena(r.id, 'oculta')));

    fila.append(tdC, tdT, tdF, tdE, tdA);
    cuerpo.appendChild(fila);
  });
}

function moderarResena(id, estado) {
  db.actualizar('resenas', id, { estado });
  recargar(); pintarResenas(); pintarDashboard();
  avisar(estado === 'aprobada' ? 'Reseña aprobada.' : 'Reseña oculta.');
}

/* ── Apariencia ──────────────────────────────────────────────────────── */
/* Solo la vista previa: cambiar el logo NO debe repintar el formulario, o se
   perderían el eslogan y los colores que la persona aún no ha guardado. */
function pintarVistaPreviaLogo() {
  const previa = $('#apariencia-logo-preview');
  if (!previa) return;
  const url = previsualizaciones.get('logo');
  /* El nombre del archivo guardado es solo metadato: no es una URL de imagen. */
  previa.src = url || '../assets/img/logo-big-maik.webp';
}

function pintarApariencia() {
  const a = DATOS.apariencia || {};
  const poner = (s, v) => { const n = $(s); if (n) n.value = v === null || v === undefined ? '' : v; };
  poner('#apariencia-eslogan', a.eslogan);
  poner('#apariencia-primario', a.colorPrimario || '#D71920');
  poner('#apariencia-secundario', a.colorSecundario || '#F97316');

  pintarVistaPreviaLogo();
  if ($('#cuenta-apariencia')) $('#cuenta-apariencia').textContent = a.logo ? 'logo propio' : 'logo actual';
  if ($('#estado-apariencia')) $('#estado-apariencia').textContent = '';
  if ($('#apariencia-error')) $('#apariencia-error').textContent = '';
  if ($('#apariencia-logo')) $('#apariencia-logo').value = '';
}

function guardarApariencia(evento) {
  if (evento) evento.preventDefault();
  const eslogan = (($('#apariencia-eslogan') || {}).value || '').trim();
  const colorPrimario = (($('#apariencia-primario') || {}).value || '#D71920');
  const colorSecundario = (($('#apariencia-secundario') || {}).value || '#F97316');

  DATOS.apariencia = Object.assign({}, DATOS.apariencia, { eslogan, colorPrimario, colorSecundario });
  if (db.guardar(DATOS)) {
    recargar(); pintarApariencia();
    avisar('Apariencia guardada.');
  }
}

/* ── Configuración ───────────────────────────────────────────────────── */
function pintarConfiguracion() {
  const c = DATOS.configuracion || {};
  const poner = (s, v) => { const n = $(s); if (n) n.value = v === null || v === undefined ? '' : v; };
  poner('#config-nombre', c.nombre);
  poner('#config-whatsapp', c.whatsapp);
  poner('#config-direccion', c.direccion);
  if ($('#cuenta-config')) $('#cuenta-config').textContent = 'Guardado en este equipo';
}

function guardarConfiguracion(evento) {
  if (evento) evento.preventDefault();
  const nombre = (($('#config-nombre') || {}).value || '').trim();
  const whatsapp = (($('#config-whatsapp') || {}).value || '').replace(/[^0-9]/g, '');
  const direccion = (($('#config-direccion') || {}).value || '').trim();
  if (nombre.length < 2) { avisar('El nombre del negocio necesita al menos 2 caracteres.'); return; }
  DATOS.configuracion = Object.assign({}, DATOS.configuracion, { nombre, whatsapp, direccion });
  if (db.guardar(DATOS)) { recargar(); pintarConfiguracion(); avisar('Configuración guardada.'); }
}

function exportarCatalogo() {
  const texto = db.exportar(DATOS);
  const fecha = new Date().toISOString().slice(0, 10);
  try {
    const blob = new Blob([texto], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'bigmaik-catalogo-' + fecha + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    avisar('Catálogo exportado (' + Math.round(texto.length / 1024) + ' KB).');
  } catch (e) {
    avisar('No se pudo exportar el catálogo.');
  }
}

function abrirRestaurar() {
  const modal = $('#modal-restaurar');
  if (!modal) return;
  if ($('#restaurar-palabra')) $('#restaurar-palabra').value = '';
  if ($('#restaurar-error')) $('#restaurar-error').textContent = '';
  modal.hidden = false;
  modal.classList.add('abierto');
  if ($('#restaurar-palabra')) $('#restaurar-palabra').focus();
}

function cerrarRestaurar() {
  const modal = $('#modal-restaurar');
  if (modal) { modal.classList.remove('abierto'); modal.hidden = true; }
}

function confirmarRestaurar() {
  const palabra = (($('#restaurar-palabra') || {}).value || '').trim().toUpperCase();
  if (palabra !== 'RESTAURAR') {
    if ($('#restaurar-error')) $('#restaurar-error').textContent = 'Escribe RESTAURAR (en mayúsculas) para confirmar.';
    return;
  }
  db.borrar();
  previsualizaciones.clear();
  cerrarRestaurar();
  recargar();
  ir(moduloActual);
  avisar('Catálogo restaurado desde la semilla.');
}

/* ── Arranque del panel ──────────────────────────────────────────────── */
async function iniciarPanel() {
  /* Sin sesión real y sin la credencial admin no se pinta nada. */
  const sesion = await db.sesionActual();
  if (!sesion.ok) { window.location.replace('index.html'); return; }
  const quien = db.usuarioActual();
  if (quien && $('#sesion-correo')) $('#sesion-correo').textContent = quien.correo || '';

  recargar();

  if (!db.hayLocal()) avisar('Sin conexión con Firebase: los cambios no se guardarán.');

  /* Si la base rechaza una escritura, el dueño se entera en pantalla. */
  document.addEventListener('bigmaik:error-guardado', (e) => {
    avisar('No se guardó: ' + ((e.detail && e.detail.mensaje) || 'la base rechazó la operación.'));
  });

  $$('.menu-lateral [data-ir]').forEach(b => b.addEventListener('click', () => ir(b.dataset.ir)));

  if ($('#hamburguesa')) $('#hamburguesa').addEventListener('click', () => abrirLateral());
  if ($('#velo')) $('#velo').addEventListener('click', () => cerrarLateral());
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    cerrarFormulario(); cerrarRestaurar(); cerrarLateral();
  });
  if ($('#salir')) $('#salir').addEventListener('click', cerrarSesion);

  /* Productos */
  if ($('#nuevo-producto')) $('#nuevo-producto').addEventListener('click', () => abrirFormulario(null));
  if ($('#form-producto')) $('#form-producto').addEventListener('submit', guardarProducto);
  if ($('#cerrar-modal')) $('#cerrar-modal').addEventListener('click', cerrarFormulario);
  if ($('#cancelar-modal')) $('#cancelar-modal').addEventListener('click', cerrarFormulario);
  if ($('#modal-producto')) $('#modal-producto').addEventListener('click', (e) => { if (e.target.id === 'modal-producto') cerrarFormulario(); });
  ['#buscar-admin', '#filtro-categoria', '#filtro-estado'].forEach(s => {
    const n = $(s);
    if (n) { n.addEventListener('input', pintarProductos); n.addEventListener('change', pintarProductos); }
  });

  /* Categorías */
  if ($('#guardar-categorias')) $('#guardar-categorias').addEventListener('click', guardarCategorias);
  if ($('#nueva-categoria')) $('#nueva-categoria').addEventListener('click', nuevaCategoria);

  /* Fotografías */
  if ($('#form-foto')) $('#form-foto').addEventListener('submit', anadirFoto);

  /* Promociones */
  if ($('#form-promo')) $('#form-promo').addEventListener('submit', guardarPromo);
  if ($('#promo-cancelar')) $('#promo-cancelar').addEventListener('click', limpiarFormPromo);

  /* Horarios */
  if ($('#guardar-horarios')) $('#guardar-horarios').addEventListener('click', guardarHorarios);

  /* Domicilios */
  if ($('#form-domicilios')) $('#form-domicilios').addEventListener('submit', guardarDomicilios);
  if ($('#domicilio-pendiente')) {
    $('#domicilio-pendiente').addEventListener('change', () => {
      if ($('#domicilio-tarifa')) $('#domicilio-tarifa').disabled = $('#domicilio-pendiente').checked;
    });
  }

  /* Apariencia */
  if ($('#form-apariencia')) $('#form-apariencia').addEventListener('submit', guardarApariencia);
  if ($('#apariencia-logo')) {
    $('#apariencia-logo').addEventListener('change', () => {
      const archivo = $('#apariencia-logo').files && $('#apariencia-logo').files[0];
      if (!archivo) return;
      const previa = previsualizaciones.get('logo');
      if (previa) URL.revokeObjectURL(previa);
      const url = URL.createObjectURL(archivo);
      previsualizaciones.set('logo', url);
      DATOS.apariencia = Object.assign({}, DATOS.apariencia, { logo: archivo.name });
      db.guardar(DATOS);
      recargar(); pintarVistaPreviaLogo();
      avisar('Logo cargado en vista previa (la subida real llega con Cloudinary).');
    });
  }
  if ($('#apariencia-logo-quitar')) {
    $('#apariencia-logo-quitar').addEventListener('click', () => {
      const previa = previsualizaciones.get('logo');
      if (previa) { URL.revokeObjectURL(previa); previsualizaciones.delete('logo'); }
      DATOS.apariencia = Object.assign({}, DATOS.apariencia, { logo: '' });
      db.guardar(DATOS); recargar(); pintarVistaPreviaLogo(); avisar('Logo propio quitado.');
    });
  }

  /* Configuración */
  if ($('#form-config')) $('#form-config').addEventListener('submit', guardarConfiguracion);
  if ($('#exportar-catalogo')) $('#exportar-catalogo').addEventListener('click', exportarCatalogo);
  if ($('#restaurar-catalogo')) $('#restaurar-catalogo').addEventListener('click', abrirRestaurar);
  if ($('#cerrar-restaurar')) $('#cerrar-restaurar').addEventListener('click', cerrarRestaurar);
  if ($('#cancelar-restaurar')) $('#cancelar-restaurar').addEventListener('click', cerrarRestaurar);
  if ($('#confirmar-restaurar')) $('#confirmar-restaurar').addEventListener('click', confirmarRestaurar);
  if ($('#modal-restaurar')) $('#modal-restaurar').addEventListener('click', (e) => { if (e.target.id === 'modal-restaurar') cerrarRestaurar(); });

  ir('dashboard');

  window.__kzAdmin = {
    get datos() { return DATOS; },
    db,
    ir,
    abrirFormulario,
    cerrarFormulario,
    guardarProducto,
    alternarVisible,
    borrarProducto,
    abrirRestaurar,
    confirmarRestaurar,
    exportarCatalogo,
    dinero
  };
}

if ($('#form-acceso')) iniciarAcceso();
if ($('#modulo-dashboard')) {
  iniciarPanel().catch((e) => {
    console.error('[Big Maik] el panel no pudo arrancar', e);
    window.location.replace('index.html');
  });
}
