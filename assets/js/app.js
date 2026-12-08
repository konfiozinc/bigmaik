/* BIG MAIK · menú público (BIG-003.2)
 *
 * Pinta cabecera, portada, filtros, contador, rejilla y carrito a partir de la
 * semilla local. Sin fotos inventadas: cada categoría tiene su patrón dibujado.
 * No escribe en Firebase y no guarda datos personales del cliente en el equipo.
 */

import { PRODUCTOS, CATEGORIAS, CONFIGURACION } from './data-seed.js';
import { FIREBASE_CONFIG, CONFIGURADO } from './firebase-config.js';
import * as carrito from './carrito.js';

const $ = (sel) => document.querySelector(sel);

const estado = {
  productos: [],
  categorias: [],
  filtro: 'todos',
  busqueda: '',
  /* Datos del cliente: viven SOLO en memoria (no se guardan en el equipo). */
  cliente: { nombre: '', modalidad: '', direccion: '' }
};

const normalizar = (t) => String(t || '')
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '');

/* ── Cabecera y contacto ─────────────────────────────────────────────── */
function pintarContacto() {
  const nombre = CONFIGURACION.nombre || 'BIG MAIK';
  document.querySelectorAll('[data-config="nombre"]').forEach(n => { n.textContent = nombre; });
  document.title = nombre + ' · Menú';

  const direccion = CONFIGURACION.direccion || '';
  document.querySelectorAll('[data-config="direccion"]').forEach(n => {
    n.textContent = direccion;
    if (!direccion) n.hidden = true;
  });

  const numero = String(CONFIGURACION.whatsapp || '').replace(/[^0-9]/g, '');
  const saludo = encodeURIComponent('Hola ' + nombre + ', quiero hacer un pedido.');
  document.querySelectorAll('[data-wa]').forEach(a => {
    a.href = numero ? 'https://wa.me/' + numero + '?text=' + saludo : '#';
    if (!numero) a.hidden = true;
  });
}

/* ── Filtros ─────────────────────────────────────────────────────────── */
function categoriasConProductos() {
  const usadas = new Set(estado.productos.map(p => p.categoria));
  return estado.categorias.filter(c => usadas.has(c.id));
}

function pintarFiltros() {
  const cont = $('#filtros');
  if (!cont) return;
  cont.textContent = '';

  const cats = categoriasConProductos();
  const opciones = [{ id: 'todos', nombre: 'Todo' }].concat(cats);
  if (estado.productos.length === 0) { cont.hidden = true; actualizarFade(); return; }
  cont.hidden = false;

  opciones.forEach(op => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pildora';
    b.textContent = op.nombre;
    b.dataset.categoria = op.id;
    b.setAttribute('aria-pressed', estado.filtro === op.id ? 'true' : 'false');
    b.addEventListener('click', () => {
      estado.filtro = op.id;
      pintarFiltros();
      pintarRejilla();
    });
    cont.appendChild(b);
  });

  actualizarFade();
}

/* Degradado del borde derecho: solo si de verdad queda contenido por ver. */
function actualizarFade() {
  const env = $('#filtros-envoltura');
  const barra = $('#filtros');
  if (!env || !barra) return;
  const hayScroll = barra.scrollWidth - barra.clientWidth > 4;
  const alFinal = barra.scrollLeft + barra.clientWidth >= barra.scrollWidth - 6;
  env.classList.toggle('hay-mas', hayScroll && !alFinal);
}

/* ── Contador ────────────────────────────────────────────────────────── */
function pintarContador(cuantos) {
  const nodo = $('#contador');
  if (!nodo) return;
  if (estado.productos.length === 0) { nodo.textContent = ''; return; }
  const total = estado.productos.length;
  const filtrando = estado.filtro !== 'todos' || estado.busqueda !== '';
  nodo.innerHTML = '';
  const strong = document.createElement('strong');
  strong.textContent = String(cuantos);
  nodo.appendChild(document.createTextNode('Mostrando '));
  nodo.appendChild(strong);
  nodo.appendChild(document.createTextNode(filtrando ? ' de ' + total + ' productos' : ' productos'));
}

/* ── Rejilla de productos ────────────────────────────────────────────── */
function visibles() {
  return estado.productos.filter(p => {
    if (p.disponible === false || p.borrador === true) return false;
    if (estado.filtro !== 'todos' && p.categoria !== estado.filtro) return false;
    if (estado.busqueda) {
      const heno = normalizar((p.nombre || '') + ' ' + (p.descripcion || ''));
      if (!heno.includes(normalizar(estado.busqueda))) return false;
    }
    return true;
  });
}

function tarjeta(p) {
  const art = document.createElement('article');
  art.className = 'tarjeta reveal';
  art.dataset.id = p.id || '';
  art.dataset.categoria = p.categoria || '';

  const media = document.createElement('div');
  media.className = 'tarjeta__media' + (p.imagen ? ' con-foto' : '');
  media.dataset.categoria = p.categoria || 'sin-categoria';

  if (p.imagen) {
    const img = document.createElement('img');
    img.src = p.imagen;
    img.alt = p.nombre || '';
    img.loading = 'lazy';
    img.width = 400;
    img.height = 300;
    media.appendChild(img);
  }

  /* Etiqueta de oferta cuando hay precio anterior. */
  const antes = Number(p.precioAnterior);
  const ahora = Number(p.precio);
  if (isFinite(antes) && antes > ahora && ahora > 0) {
    const rebaja = Math.round((1 - ahora / antes) * 100);
    const badge = document.createElement('span');
    badge.className = 'badge' + (rebaja >= 20 ? '' : ' badge--naranja');
    badge.textContent = rebaja > 0 ? '-' + rebaja + '%' : 'Oferta';
    badge.title = 'Antes ' + carrito.dinero(antes);
    media.appendChild(badge);
  }

  art.appendChild(media);

  const cuerpo = document.createElement('div');
  cuerpo.className = 'tarjeta__cuerpo';

  const h3 = document.createElement('h3');
  h3.className = 'tarjeta__nombre';
  h3.textContent = p.nombre || '(sin nombre)';
  cuerpo.appendChild(h3);

  if (p.descripcion) {
    const d = document.createElement('p');
    d.className = 'tarjeta__desc';
    d.textContent = p.descripcion;
    cuerpo.appendChild(d);
  }

  const pie = document.createElement('div');
  pie.className = 'tarjeta__pie';

  const precio = document.createElement('div');
  precio.className = 'precio';
  const actual = document.createElement('span');
  actual.className = 'precio__actual';
  actual.textContent = carrito.dinero(p.precio);
  precio.appendChild(actual);
  if (isFinite(antes) && antes > ahora) {
    const previo = document.createElement('span');
    previo.className = 'precio__anterior';
    previo.textContent = carrito.dinero(antes);
    precio.appendChild(previo);
  }
  pie.appendChild(precio);

  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'boton-agregar';
  boton.textContent = '+';
  boton.setAttribute('aria-label', 'Agregar ' + (p.nombre || 'producto') + ' al pedido');
  boton.addEventListener('click', () => {
    carrito.agregar(p);
    refrescarCarrito();
    avisar('Agregado: ' + (p.nombre || 'producto'));
  });
  pie.appendChild(boton);

  cuerpo.appendChild(pie);
  art.appendChild(cuerpo);
  return art;
}

function pintarRejilla() {
  const cont = $('#rejilla');
  const vacio = $('#vacio');
  if (!cont) return;
  cont.textContent = '';

  const lista = visibles();

  if (estado.productos.length === 0) {
    if (vacio) {
      vacio.hidden = false;
      const motivo = vacio.querySelector('[data-motivo]');
      if (motivo) motivo.textContent = 'El catálogo está vacío: no hay productos cargados.';
    }
    cont.hidden = true;
    pintarContador(0);
    return;
  }
  if (vacio) vacio.hidden = true;
  cont.hidden = false;
  pintarContador(lista.length);

  if (lista.length === 0) {
    const p = document.createElement('p');
    p.className = 'aviso';
    p.textContent = 'Ningún producto coincide con la búsqueda.';
    cont.appendChild(p);
    return;
  }

  const tarjetas = lista.map(prod => cont.appendChild(tarjeta(prod)));
  revelar(tarjetas);
}

/* ── KZ Reveal (BIG-011) ──────────────────────────────────────────────────
   Aparición progresiva de las tarjetas al entrar en pantalla. Reglas:
   · Con «reducir movimiento» o sin IntersectionObserver: todo visible, sin
     animación (nunca se oculta contenido a quien no puede animarlo).
   · Las tarjetas las crea este mismo módulo, así que sin JavaScript no hay
     ninguna tarjeta oculta: el respaldo <noscript> se ve siempre.
   · Al filtrar o buscar se crean tarjetas nuevas: el observador las vuelve a
     enganchar y las que ya están en pantalla se muestran al instante. */
let observadorReveal = null;
const yaRevelados = new WeakSet();

function prefiereMenosMovimiento() {
  return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

function revelar(nodos) {
  const lista = (nodos || []).filter(Boolean);
  if (!lista.length) return;

  if (prefiereMenosMovimiento() || !('IntersectionObserver' in window)) {
    lista.forEach(n => { n.dataset.visible = 'true'; });
    return;
  }

  if (!observadorReveal) {
    /* rootMargin 0 y threshold 0: la tarjeta se revela en cuanto asoma por el
       borde inferior. Con un margen negativo (patrón editorial) las tarjetas
       que apenas entran se quedaban un momento invisibles y se veía un hueco. */
    observadorReveal = new IntersectionObserver((entradas) => {
      entradas.forEach(entrada => {
        if (!entrada.isIntersecting) return;
        entrada.target.dataset.visible = 'true';
        observadorReveal.unobserve(entrada.target);
      });
    }, { rootMargin: '0px', threshold: 0 });
  }

  lista.forEach(n => {
    if (yaRevelados.has(n)) return;
    yaRevelados.add(n);
    observadorReveal.observe(n);
  });
}

/* ── Carrito en pantalla ─────────────────────────────────────────────── */
function avisar(texto) {
  const nodo = $('#aviso');
  if (!nodo) return;
  nodo.textContent = texto || '';
  if (texto) {
    clearTimeout(avisar._t);
    avisar._t = setTimeout(() => { nodo.textContent = ''; }, 2600);
  }
}

function lineaCarrito(item) {
  const li = document.createElement('li');
  li.className = 'linea';
  li.dataset.id = item.id;

  const sup = document.createElement('div');
  sup.className = 'linea__sup';
  const nom = document.createElement('span');
  nom.className = 'linea__nombre';
  nom.textContent = item.cantidad + 'x ' + item.nombre;
  const pre = document.createElement('span');
  pre.className = 'linea__precio';
  pre.textContent = carrito.dinero(item.precio * item.cantidad);
  sup.appendChild(nom);
  sup.appendChild(pre);
  li.appendChild(sup);

  const ctrl = document.createElement('div');
  ctrl.className = 'linea__controles';

  const menos = document.createElement('button');
  menos.type = 'button';
  menos.className = 'paso';
  menos.textContent = '−';
  menos.setAttribute('aria-label', 'Quitar una unidad de ' + item.nombre);
  menos.addEventListener('click', () => { carrito.cambiarCantidad(item.id, -1); refrescarCarrito(); });

  const cant = document.createElement('span');
  cant.className = 'linea__cantidad';
  cant.textContent = item.cantidad;

  const mas = document.createElement('button');
  mas.type = 'button';
  mas.className = 'paso';
  mas.textContent = '+';
  mas.setAttribute('aria-label', 'Añadir una unidad de ' + item.nombre);
  mas.addEventListener('click', () => { carrito.cambiarCantidad(item.id, 1); refrescarCarrito(); });

  const quitar = document.createElement('button');
  quitar.type = 'button';
  quitar.className = 'linea__quitar';
  quitar.textContent = 'Quitar';
  quitar.addEventListener('click', () => { carrito.quitar(item.id); refrescarCarrito(); });

  ctrl.appendChild(menos);
  ctrl.appendChild(cant);
  ctrl.appendChild(mas);
  ctrl.appendChild(quitar);
  li.appendChild(ctrl);

  const nota = document.createElement('input');
  nota.className = 'linea__nota';
  nota.type = 'text';
  nota.maxLength = 140;
  nota.placeholder = 'Observaciones (sin cebolla, término medio…)';
  nota.value = item.nota || '';
  nota.addEventListener('input', () => { carrito.ponerNota(item.id, nota.value); refrescarTotales(); });
  li.appendChild(nota);

  return li;
}

/* ── Datos del cliente ───────────────────────────────────────────────── */
function leerCliente() {
  const nombre = $('#cliente-nombre');
  const direccion = $('#cliente-direccion');
  const radio = document.querySelector('input[name="modalidad"]:checked');
  estado.cliente = {
    nombre: nombre ? nombre.value.trim() : '',
    modalidad: radio ? radio.value : '',
    direccion: direccion ? direccion.value.trim() : ''
  };
  return estado.cliente;
}

function pintarCamposCliente() {
  const domicilio = estado.cliente.modalidad === 'domicilio';
  const campo = $('#campo-direccion');
  const radio = document.querySelector('input[name="modalidad"]:checked');

  if (campo) campo.hidden = !domicilio;
  if (domicilio) {
    const input = $('#cliente-direccion');
    if (input) { input.required = true; input.value = estado.cliente.direccion || ''; }
  }
  const aviso = $('#aviso-domicilio');
  if (aviso) aviso.hidden = !domicilio;

  /* Si cambia a recoger, la dirección deja de pedirse y no se arrastra. */
  if (!domicilio && radio) {
    estado.cliente.direccion = '';
    const input = $('#cliente-direccion');
    if (input) { input.value = ''; input.required = false; }
  }
}

function faltanDatos() {
  const c = leerCliente();
  if (!c.nombre) return 'Falta tu nombre.';
  if (!c.modalidad) return 'Elige Domicilio o Recoger en el local.';
  if (c.modalidad === 'domicilio' && !c.direccion) return 'Falta la dirección de entrega.';
  return '';
}

function refrescarTotales() {
  const items = carrito.leer().items;
  const t = carrito.totales(items);
  const sub = $('#subtotal');
  const tot = $('#total');
  if (sub) sub.textContent = carrito.dinero(t.subtotal);
  if (tot) tot.textContent = carrito.dinero(t.total);

  const boton = $('#boton-pedir');
  if (boton) {
    const falta = faltanDatos();
    const hayPedido = items.length > 0;
    boton.disabled = !hayPedido || falta !== '';
    boton.dataset.url = hayPedido && falta === '' ? carrito.urlPedido(items, CONFIGURACION, estado.cliente) : '';
    boton.title = falta && hayPedido ? falta : '';
  }
}

function refrescarCarrito() {
  const { items, reparado } = carrito.leer();
  const lista = $('#lineas');
  if (lista) {
    lista.textContent = '';
    items.forEach(it => lista.appendChild(lineaCarrito(it)));
  }

  const cuenta = $('#cuenta');
  const t = carrito.totales(items);
  if (cuenta) cuenta.textContent = String(t.unidades);

  const fab = $('#carrito-fab');
  if (fab) {
    fab.hidden = items.length === 0;
    /* BIG-011 · nombre accesible. En móvil el texto «Ver pedido» se oculta con
       display:none, así que el botón se quedaba sin nombre para un lector de
       pantalla: solo anunciaba el número. */
    const unidades = t.unidades;
    fab.setAttribute('aria-label',
      'Ver pedido: ' + unidades + ' producto' + (unidades === 1 ? '' : 's') +
      (items.length ? ' en ' + items.length + ' línea' + (items.length === 1 ? '' : 's') : ''));
    /* Al cambiar el pedido el botón vuelve a la vista: nunca se queda oculto
       justo después de añadir un producto. */
    if (!fab.hidden) fab.classList.remove('oculto');
  }

  refrescarTotales();

  if (reparado) avisar('El pedido guardado estaba dañado: se empezó de cero.');
}

function abrirPanel(abrir) {
  const panel = $('#panel');
  if (!panel) return;
  const quiero = abrir === undefined ? !panel.classList.contains('abierto') : !!abrir;
  panel.classList.toggle('abierto', quiero);
  panel.hidden = !quiero;
  const fab = $('#carrito-fab');
  if (fab) fab.setAttribute('aria-expanded', quiero ? 'true' : 'false');
  if (quiero) {
    const cerrar = $('#panel-cerrar');
    if (cerrar) cerrar.focus();
  }
}

/* ── Arranque ────────────────────────────────────────────────────────── */

/* Lee el catálogo publicado en RTDB (`bigmaik/publico`). Devuelve null si no
   hay configuración, si la base está vacía o si falla la conexión: en ese caso
   el menú usa la semilla local. Las reglas solo permiten LEER aquí. */
async function leerRTDB() {
  if (!CONFIGURADO || !FIREBASE_CONFIG.databaseURL) return null;
  try {
    const [{ initializeApp }, rtdb] = await Promise.all([
      import('https://www.gstatic.com/firebasejs/10.13.2/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/10.13.2/firebase-database.js')
    ]);
    const app = initializeApp(FIREBASE_CONFIG);
    const db = rtdb.getDatabase(app);
    /* Se leen los TRES nodos permitidos por separado: las reglas dan lectura
       pública a cada hijo de `publico`, pero NO al nodo padre (leer
       `bigmaik/publico` entero se deniega por diseño: mínimo privilegio). */
    const [pSnap, cSnap, cfgSnap] = await Promise.all([
      rtdb.get(rtdb.ref(db, 'bigmaik/publico/productos')),
      rtdb.get(rtdb.ref(db, 'bigmaik/publico/categorias')),
      rtdb.get(rtdb.ref(db, 'bigmaik/publico/configuracion'))
    ]);
    if (!pSnap.exists()) return null;
    /* RTDB guarda cada lista como un objeto {clave: valor} y la CLAVE es el
       identificador del producto o de la categoría. Hay que conservarla:
       con Object.values() el id se pierde y, sin id, el filtro por categoría
       no encuentra nada y el carrito mete todos los productos en la MISMA
       línea (String(undefined) → "undefined"). BIG-008. */
    const productos = aLista(pSnap);
    if (!productos.length) return null;
    return {
      productos,
      categorias: cSnap.exists() ? aLista(cSnap) : [],
      configuracion: cfgSnap.exists() ? cfgSnap.val() : null
    };
  } catch (e) {
    console.info('[BIG MAIK] RTDB no disponible, se usa la semilla:', (e && e.message) || e);
    return null;
  }
}

/** Convierte un nodo-lista de RTDB en array conservando la clave como `id`. */
function aLista(snap) {
  const valor = (snap && typeof snap.val === 'function') ? (snap.val() || {}) : (snap || {});
  if (Array.isArray(valor)) return valor.filter(Boolean).map((x, i) => Object.assign({ id: String(x && x.id ? x.id : i) }, x));
  return Object.keys(valor).map(clave => {
    const dato = valor[clave];
    const item = (dato && typeof dato === 'object') ? Object.assign({}, dato) : { valor: dato };
    /* La clave del nodo manda: es el id real del producto o la categoría. */
    item.id = clave;
    return item;
  });
}

async function cargaProductos() {
  const remoto = await leerRTDB();
  const productos = remoto ? remoto.productos : PRODUCTOS;
  const categorias = remoto ? remoto.categorias : CATEGORIAS;

  if (remoto && remoto.configuracion) {
    Object.assign(CONFIGURACION, {
      nombre: remoto.configuracion.nombre || CONFIGURACION.nombre,
      whatsapp: remoto.configuracion.whatsapp || CONFIGURACION.whatsapp,
      direccion: remoto.configuracion.direccion || CONFIGURACION.direccion,
      logo: remoto.configuracion.logo || CONFIGURACION.logo
    });
  }

  estado.origen = remoto ? 'rtdb' : 'semilla';
  estado.productos = (productos || []).filter(p => p && p.disponible !== false && p.borrador !== true);

  const derivadas = [];
  const vistas = new Set();
  estado.productos.forEach(p => {
    if (!p.categoria || vistas.has(p.categoria)) return;
    vistas.add(p.categoria);
    const definida = (categorias || []).find(c => c.id === p.categoria);
    derivadas.push({ id: p.categoria, nombre: definida ? definida.nombre : p.categoria });
  });
  estado.categorias = (categorias && categorias.length ? categorias : derivadas)
    .slice()
    .sort((a, b) => (Number(a.orden) || 0) - (Number(b.orden) || 0));

  document.documentElement.dataset.origen = estado.origen;
}

function enganchar() {
  const buscar = $('#buscar');
  if (buscar) {
    buscar.addEventListener('input', () => {
      estado.busqueda = buscar.value.trim();
      pintarRejilla();
    });
  }

  const barraFiltros = $('#filtros');
  if (barraFiltros) {
    barraFiltros.addEventListener('scroll', actualizarFade, { passive: true });
  }
  window.addEventListener('resize', actualizarFade);

  /* El botón del carrito se aparta al bajar para no tapar los «+» de las
     tarjetas que pasan por su esquina; vuelve al subir, al llegar arriba y
     700 ms después de dejar de hacer scroll (para que nunca quede perdido). */
  let yPrevio = window.scrollY || 0;
  let pendiente = false;
  let temporizadorFab = null;

  const revelarFab = () => {
    const fab = $('#carrito-fab');
    if (fab && !fab.hidden) fab.classList.remove('oculto');
  };

  window.addEventListener('scroll', () => {
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(() => {
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      const fab = $('#carrito-fab');
      if (fab && !fab.hidden) {
        if (y > yPrevio + 6) fab.classList.add('oculto');
        else if (y < yPrevio - 6) fab.classList.remove('oculto');
        if (y < 60) fab.classList.remove('oculto');
      }
      yPrevio = y;
      pendiente = false;
    });
    clearTimeout(temporizadorFab);
    temporizadorFab = setTimeout(revelarFab, 700);
    actualizarFade();
  }, { passive: true });

  const fab = $('#carrito-fab');
  if (fab) fab.addEventListener('click', () => abrirPanel());

  const cerrar = $('#panel-cerrar');
  if (cerrar) cerrar.addEventListener('click', () => abrirPanel(false));

  const panel = $('#panel');
  if (panel) panel.addEventListener('click', (e) => { if (e.target === panel) abrirPanel(false); });

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') abrirPanel(false); });

  const nombre = $('#cliente-nombre');
  if (nombre) nombre.addEventListener('input', () => { leerCliente(); refrescarTotales(); });

  const direccion = $('#cliente-direccion');
  if (direccion) direccion.addEventListener('input', () => { leerCliente(); refrescarTotales(); });

  document.querySelectorAll('input[name="modalidad"]').forEach(r => {
    r.addEventListener('change', () => { leerCliente(); pintarCamposCliente(); refrescarTotales(); });
  });

  const pedir = $('#boton-pedir');
  if (pedir) {
    pedir.addEventListener('click', () => {
      const falta = faltanDatos();
      if (falta) { avisar(falta); return; }
      const url = pedir.dataset.url || carrito.urlPedido(undefined, CONFIGURACION, estado.cliente);
      if (!url) { avisar('Añade algún producto antes de pedir.'); return; }
      window.open(url, '_blank', 'noopener');
    });
  }
}

async function iniciar() {
  pintarContacto();
  await cargaProductos();
  pintarContacto();   /* la configuración de RTDB puede cambiar nombre, logo o dirección */
  pintarFiltros();
  pintarRejilla();
  pintarCamposCliente();
  refrescarCarrito();
  enganchar();

  window.__kzBig = {
    estado,
    render: () => { pintarFiltros(); pintarRejilla(); },
    cargarProductos: (lista, cats) => {
      estado.productos = (lista || []).filter(p => p && p.disponible !== false && p.borrador !== true);
      estado.categorias = cats || [];
      pintarFiltros(); pintarRejilla();
    },
    carrito,
    refrescarCarrito,
    abrirPanel,
    actualizarFade,
    leerCliente,
    faltanDatos,
    CONFIGURACION
  };
}

iniciar();
