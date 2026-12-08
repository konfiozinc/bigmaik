/* BIG MAIK · carrito de compra (BIG-003)
 *
 * Guarda el pedido en localStorage para que sobreviva a recargas y cierres.
 * No toca Firebase ni la red: aquí solo se calculan líneas y totales.
 *
 * Si el almacenamiento está corrupto (JSON roto, forma inesperada, cuota llena)
 * NO se rompe la página: se descarta lo guardado, se avisa y se empieza de cero.
 */

const CLAVE = 'bigmaik_carrito_v1';
const VERSION = 1;

/* Formato de dinero colombiano sin decimales. */
export const dinero = (valor) => {
  const n = Number(valor);
  if (!isFinite(n) || n <= 0) return '—';
  return '$' + n.toLocaleString('es-CO', { maximumFractionDigits: 0 });
};

const lineaValida = (x) =>
  x && typeof x === 'object' &&
  typeof x.id === 'string' && x.id !== '' &&
  typeof x.nombre === 'string' &&
  isFinite(Number(x.precio)) &&
  isFinite(Number(x.cantidad)) && Number(x.cantidad) > 0;

/**
 * Lee el carrito. Devuelve { items, reparado }.
 * `reparado` es true cuando había algo guardado y se descartó por inválido.
 */
export function leer() {
  let crudo = null;
  try { crudo = window.localStorage.getItem(CLAVE); } catch (e) { return { items: [], reparado: false }; }
  if (!crudo) return { items: [], reparado: false };

  let datos = null;
  try { datos = JSON.parse(crudo); } catch (e) { datos = null; }

  if (!datos || typeof datos !== 'object' || !Array.isArray(datos.items) || datos.v !== VERSION) {
    vaciar();
    return { items: [], reparado: true };
  }

  const limpios = datos.items
    .filter(lineaValida)
    .map(x => ({
      id: String(x.id),
      nombre: String(x.nombre),
      precio: Math.max(0, Math.round(Number(x.precio))),
      cantidad: Math.min(99, Math.max(1, Math.round(Number(x.cantidad)))),
      nota: typeof x.nota === 'string' ? x.nota.slice(0, 140) : ''
    }));

  const huboSucios = limpios.length !== datos.items.length;
  if (huboSucios) guardar(limpios);
  return { items: limpios, reparado: huboSucios };
}

/** Guarda. Si el almacenamiento falla, no rompe nada (modo memoria). */
export function guardar(items) {
  try {
    window.localStorage.setItem(CLAVE, JSON.stringify({ v: VERSION, items }));
    return true;
  } catch (e) {
    return false;   /* cuota llena o navegación privada: la sesión sigue en memoria */
  }
}

export function vaciar() {
  try { window.localStorage.removeItem(CLAVE); } catch (e) { }
}

/** Añade una unidad del producto (o suma si ya está). Devuelve el carrito nuevo. */
export function agregar(producto) {
  const { items } = leer();
  const id = String(producto.id);
  const ya = items.find(x => x.id === id);
  if (ya) {
    ya.cantidad = Math.min(99, ya.cantidad + 1);
  } else {
    items.push({
      id,
      nombre: String(producto.nombre || '(sin nombre)'),
      precio: Math.max(0, Math.round(Number(producto.precio) || 0)),
      cantidad: 1,
      nota: ''
    });
  }
  guardar(items);
  return items;
}

export function cambiarCantidad(id, delta) {
  const { items } = leer();
  const linea = items.find(x => x.id === String(id));
  if (!linea) return items;
  linea.cantidad = Math.min(99, Math.max(0, linea.cantidad + delta));
  const finales = items.filter(x => x.cantidad > 0);
  guardar(finales);
  return finales;
}

export function quitar(id) {
  const { items } = leer();
  const finales = items.filter(x => x.id !== String(id));
  guardar(finales);
  return finales;
}

export function ponerNota(id, texto) {
  const { items } = leer();
  const linea = items.find(x => x.id === String(id));
  if (!linea) return items;
  linea.nota = String(texto || '').slice(0, 140);
  guardar(items);
  return items;
}

/** Totales del pedido. */
export function totales(items) {
  const lista = items || leer().items;
  const subtotal = lista.reduce((s, x) => s + x.precio * x.cantidad, 0);
  const unidades = lista.reduce((s, x) => s + x.cantidad, 0);
  return { subtotal, total: subtotal, unidades, lineas: lista.length };
}

/**
 * Mensaje de WhatsApp con el pedido formateado.
 * Incluye los datos del cliente (BIG-003.2): nombre, modalidad y, solo si es
 * domicilio, la dirección de entrega que escribió la persona. La dirección del
 * LOCAL no va en el mensaje: el mensaje se lo manda el cliente al local, así que
 * la única dirección útil ahí es la de entrega.
 */
export function mensajePedido(items, config, cliente) {
  const lista = items || leer().items;
  const { total } = totales(lista);
  const nombre = (config && config.nombre) || 'BIG MAIK';
  const cli = cliente || {};

  if (!lista.length) return '';

  const lineas = lista.map(x => {
    const base = '• ' + x.cantidad + 'x ' + x.nombre + ' — ' + dinero(x.precio * x.cantidad);
    return x.nota ? base + '\n   Nota: ' + x.nota : base;
  });

  const partes = [
    'Hola ' + nombre + ' 👋 Quiero pedir:',
    '',
    lineas.join('\n'),
    '',
    'Total: ' + dinero(total)
  ];

  if (cli.nombre) partes.push('Nombre: ' + cli.nombre);
  if (cli.modalidad === 'domicilio') {
    partes.push('Modalidad: Domicilio');
    if (cli.direccion) partes.push('Dirección de entrega: ' + cli.direccion);
    partes.push('Costo de domicilio: pendiente de confirmar');
  } else if (cli.modalidad === 'recoger') {
    partes.push('Modalidad: Recoger en el local');
  }

  return partes.join('\n');
}

/** URL de wa.me lista para abrir (o cadena vacía si no hay pedido o número). */
export function urlPedido(items, config, cliente) {
  const numero = String((config && config.whatsapp) || '').replace(/[^0-9]/g, '');
  const texto = mensajePedido(items, config, cliente);
  if (!numero || !texto) return '';
  return 'https://wa.me/' + numero + '?text=' + encodeURIComponent(texto);
}

/** Unidades totales, para el contador del botón flotante. */
export function contar() {
  return totales().unidades;
}
