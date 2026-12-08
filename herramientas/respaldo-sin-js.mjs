/* BIG MAIK · respaldo del menú para navegadores sin JavaScript (H-06)
 *
 * El menú se pinta con JavaScript a partir de Firebase. Este script genera un
 * respaldo estático (categorías + productos + precios + contacto) y lo escribe
 * dentro del bloque marcado en `index.html`:
 *
 *     <!-- respaldo-sin-js:inicio ... -->
 *     <!-- respaldo-sin-js:fin -->
 *
 * Lee SOLO los nodos públicos de la base, en anónimo: no necesita credenciales
 * ni cuenta de servicio. Se ejecuta desde la raíz del proyecto:
 *
 *     node herramientas/respaldo-sin-js.mjs
 *
 * Cuándo hay que volver a ejecutarlo: cada vez que se cambien precios, nombres
 * de productos o categorías desde el panel. Mientras no se ejecute, el respaldo
 * muestra los precios de la última vez (lo dice la fecha que aparece arriba).
 */

import { readFileSync, writeFileSync } from "node:fs";

const RAIZ = new URL("..", import.meta.url);
const HTML = new URL("index.html", RAIZ);
const BASE = "https://bigmaik-menu-default-rtdb.firebaseio.com/bigmaik/publico/";

const leer = async (ruta) => {
  const r = await fetch(BASE + ruta + ".json");
  if (!r.ok) throw new Error("La base respondió " + r.status + " al leer " + ruta);
  return r.json();
};

const dinero = (valor) => {
  const n = Number(valor);
  if (!isFinite(n) || n <= 0) return "precio por confirmar";
  return "$" + n.toLocaleString("es-CO", { maximumFractionDigits: 0 });
};

const escapar = (texto) => String(texto === undefined || texto === null ? "" : texto)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/* Las listas de RTDB son objetos {clave: valor}: la clave ES el id. */
const lista = (nodo) => (nodo && typeof nodo === "object"
  ? Object.entries(nodo).map(([id, valor]) => Object.assign({ id }, (valor && typeof valor === "object") ? valor : { valor }))
  : []);

const [productosNodo, categoriasNodo, configNodo] = await Promise.all([
  leer("productos"), leer("categorias"), leer("configuracion")
]);

const productos = lista(productosNodo)
  .filter(p => p && p.disponible !== false && p.borrador !== true)
  .sort((a, b) => (Number(a.orden) || 0) - (Number(b.orden) || 0));
const categorias = lista(categoriasNodo).sort((a, b) => (Number(a.orden) || 0) - (Number(b.orden) || 0));
const config = configNodo || {};

if (!productos.length) {
  console.error("La base no devolvió productos publicados: no se toca el respaldo.");
  process.exit(1);
}

const nombreCat = (id) => {
  const c = categorias.find(x => x.id === id);
  return c ? c.nombre : (id || "Otros");
};

const grupos = new Map();
productos.forEach(p => {
  const clave = p.categoria || "otros";
  if (!grupos.has(clave)) grupos.set(clave, []);
  grupos.get(clave).push(p);
});

const bloques = [...grupos.entries()].map(([idCat, items]) => {
  const filas = items.map(p => {
    const precio = dinero(p.precio);
    const antes = Number(p.precioAnterior) > Number(p.precio)
      ? ' <s>' + dinero(p.precioAnterior) + "</s>" : "";
    const nota = p.descripcion ? '<span class="respaldo__nota">' + escapar(p.descripcion) + "</span>" : "";
    return '        <li><span class="respaldo__nombre">' + escapar(p.nombre) + "</span>" + nota +
      ' <span class="respaldo__precio">' + precio + antes + "</span></li>";
  }).join("\n");
  return '      <div class="respaldo__grupo">\n        <h3>' + escapar(nombreCat(idCat)) + "</h3>\n        <ul>\n" + filas + "\n        </ul>\n      </div>";
});

const whatsapp = String(config.whatsapp || "").replace(/[^0-9]/g, "");
const fecha = new Date().toISOString().slice(0, 10);

const bloque = [
  "    <noscript>",
  '      <section class="respaldo" aria-label="Menú completo">',
  '        <p class="respaldo__aviso">',
  "          Estás viendo el menú en <strong>modo básico</strong> porque tu navegador tiene JavaScript",
  "          desactivado. Para ver el menú interactivo y pedir con carrito, actívalo o escríbenos por WhatsApp.",
  "        </p>",
  '        <p class="respaldo__contacto">',
  "          <strong>" + escapar(config.nombre || "BIG MAIK") + "</strong>" +
    (config.direccion ? " · " + escapar(config.direccion) : "") +
    (whatsapp ? ' · <a href="https://wa.me/' + whatsapp + '?text=Hola%2C%20quiero%20hacer%20un%20pedido">Pedir por WhatsApp</a>' : ""),
  "        </p>",
  '        <p class="respaldo__fecha">Precios informativos · respaldo generado el <strong>' + fecha + "</strong> desde el sistema (" + productos.length + " productos)</p>",
  bloques.join("\n"),
  "      </section>",
  "    </noscript>"
].join("\n");

const html = readFileSync(HTML, "utf8");
const inicio = html.indexOf("<!-- respaldo-sin-js:inicio");
const fin = html.indexOf("<!-- respaldo-sin-js:fin -->");
if (inicio === -1 || fin === -1 || fin < inicio) {
  console.error("No encontré las marcas del respaldo en index.html.");
  process.exit(1);
}

const desde = html.indexOf("\n", inicio) + 1;
const nuevo = html.slice(0, desde) + bloque + "\n    " + html.slice(fin);
writeFileSync(HTML, nuevo, "utf8");

console.log("Respaldo sin JavaScript regenerado.");
console.log("  productos: " + productos.length + " en " + grupos.size + " categorías");
console.log("  fecha: " + fecha);
console.log("  archivo: " + HTML.pathname.replace(/^\//, ""));
