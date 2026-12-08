/* BIG MAIK · semilla del catálogo comercial (BIG-003.1)
 *
 * 31 registros transcritos, tal como los entregó el director en la orden
 * BIG-003.1. No se ha añadido, quitado ni reinterpretado ningún dato: ni
 * ingredientes, ni fotografías, ni precios. `precioAnterior` va a null cuando
 * la captura no mostraba precio tachado.
 *
 * Reparto (coherente con database.rules.json):
 *   PRODUCTOS  (24) → bigmaik/publico/productos   · visible en el menú
 *   BORRADORES  (7) → bigmaik/privado/borradores  · NUNCA se publican
 *
 * Regla aplicada: `borrador: true` implica `disponible: false`.
 * `descripcion` e `imagen` quedan vacías: no se inventan; sin foto, la tarjeta
 * pinta el marcador de parrilla dibujado.
 *
 * Forma de cada producto:
 *   { id, nombre, precio, precioAnterior, categoria, descripcion, imagen,
 *     disponible, borrador }
 */

export const PRODUCTOS = [
  /* ── Hamburguesas (3) ─────────────────────────────────────────────── */
  { id: 'hamburguesa-paisa', nombre: 'Hamburguesa paisa', precio: 24000, precioAnterior: null, categoria: 'hamburguesas', descripcion: '', imagen: '', disponible: true, borrador: false },
  { id: 'hamburguesa-doble', nombre: 'Hamburguesa doble', precio: 19500, precioAnterior: null, categoria: 'hamburguesas', descripcion: '', imagen: '', disponible: true, borrador: false },
  { id: 'hamburguesa-sencilla', nombre: 'Hamburguesa sencilla', precio: 16500, precioAnterior: null, categoria: 'hamburguesas', descripcion: '', imagen: '', disponible: true, borrador: false },

  /* ── Mandinetas y salchipapas (6 de 8: 2 en borrador) ─────────────── */
  { id: 'mandi-pollo-personal', nombre: 'Mandi-pollo personal', precio: 11000, precioAnterior: null, categoria: 'mandinetas', descripcion: '', imagen: '', disponible: true, borrador: false },
  { id: 'mandi-pollo-grande', nombre: 'Mandi-pollo grande', precio: 14000, precioAnterior: null, categoria: 'mandinetas', descripcion: '', imagen: '', disponible: true, borrador: false },
  { id: 'mandi-pollo-mega', nombre: 'Mandi-pollo mega', precio: 19000, precioAnterior: null, categoria: 'mandinetas', descripcion: '', imagen: '', disponible: true, borrador: false },
  { id: 'mandi-carne-personal', nombre: 'Mandi-carne personal', precio: 13000, precioAnterior: null, categoria: 'mandinetas', descripcion: '', imagen: '', disponible: true, borrador: false },
  { id: 'mandi-carne-grande', nombre: 'Mandi-carne grande', precio: 16000, precioAnterior: null, categoria: 'mandinetas', descripcion: '', imagen: '', disponible: true, borrador: false },
  { id: 'mandi-carne-mega', nombre: 'Mandi-carne mega', precio: 22000, precioAnterior: null, categoria: 'mandinetas', descripcion: '', imagen: '', disponible: true, borrador: false },

  /* ── Parrilla, carnes y picadas (7 de 10: 3 en borrador) ──────────── */
  { id: 'carne-res', nombre: 'Carne de res', precio: 16000, precioAnterior: 19500, categoria: 'parrilla', descripcion: '', imagen: '', disponible: true, borrador: false },
  { id: 'carne-cerdo', nombre: 'Carne de cerdo', precio: 14500, precioAnterior: 17500, categoria: 'parrilla', descripcion: '', imagen: '', disponible: true, borrador: false },
  { id: 'chorizo-pequeno', nombre: 'Chorizo pequeño', precio: 8000, precioAnterior: 11000, categoria: 'parrilla', descripcion: '', imagen: '', disponible: true, borrador: false },
  { id: 'chorizo-grande', nombre: 'Chorizo grande', precio: 13500, precioAnterior: 16500, categoria: 'parrilla', descripcion: '', imagen: '', disponible: true, borrador: false },
  { id: 'chuzo-cerdo', nombre: 'Chuzo de cerdo', precio: 13000, precioAnterior: 16000, categoria: 'parrilla', descripcion: '', imagen: '', disponible: true, borrador: false },
  { id: 'costillas-01', nombre: 'Costillas', precio: 14500, precioAnterior: 17500, categoria: 'parrilla', descripcion: '', imagen: '', disponible: true, borrador: false },
  { id: 'picada-pequena', nombre: 'Picada pequeña', precio: 38000, precioAnterior: null, categoria: 'parrilla', descripcion: '', imagen: '', disponible: true, borrador: false },

  /* ── Arepas y patacones (2 de 3: 1 en borrador) ───────────────────── */
  { id: 'arepa-pollo', nombre: 'Arepa con pollo', precio: 11000, precioAnterior: null, categoria: 'arepas-patacones', descripcion: '', imagen: '', disponible: true, borrador: false },
  { id: 'patacones', nombre: 'Patacones', precio: 13000, precioAnterior: 16000, categoria: 'arepas-patacones', descripcion: '', imagen: '', disponible: true, borrador: false },

  /* ── Bebidas (6 de 7: 1 en borrador) ─────────────────────────────── */
  { id: 'cola-pola', nombre: 'Cola & Pola', precio: 4000, precioAnterior: null, categoria: 'bebidas', descripcion: '', imagen: '', disponible: true, borrador: false },
  { id: 'hit-tropical', nombre: 'Hit tropical', precio: 4000, precioAnterior: null, categoria: 'bebidas', descripcion: '', imagen: '', disponible: true, borrador: false },
  { id: 'quatro-400', nombre: 'Quatro 400 ml', precio: 4000, precioAnterior: null, categoria: 'bebidas', descripcion: '', imagen: '', disponible: true, borrador: false },
  { id: 'coca-cola-400', nombre: 'Coca-Cola 400 ml', precio: 4000, precioAnterior: null, categoria: 'bebidas', descripcion: '', imagen: '', disponible: true, borrador: false },
  { id: 'quatro-1500', nombre: 'Quatro 1,5 litros', precio: 7000, precioAnterior: null, categoria: 'bebidas', descripcion: '', imagen: '', disponible: true, borrador: false },
  { id: 'coca-cola-1500', nombre: 'Coca-Cola 1,5 litros', precio: 8000, precioAnterior: null, categoria: 'bebidas', descripcion: '', imagen: '', disponible: true, borrador: false }
];

/* Los 7 que la orden marca como dudosos. Nunca salen al menú, al buscador ni
   al carrito: `borrador: true` implica `disponible: false`. */
export const BORRADORES = [
  { id: 'mandineta-mediana', nombre: 'Mandineta mediana', precio: 10000, precioAnterior: null, categoria: 'mandinetas', descripcion: '', imagen: '', disponible: false, borrador: true },
  { id: 'mandineta-grande', nombre: 'Mandineta grande', precio: 14000, precioAnterior: null, categoria: 'mandinetas', descripcion: '', imagen: '', disponible: false, borrador: true },
  { id: 'chuzo-pollo', nombre: 'Chuzo de pollo ahumado', precio: 16000, precioAnterior: null, categoria: 'parrilla', descripcion: '', imagen: '', disponible: false, borrador: true },
  { id: 'costillas-02', nombre: 'Costillas', precio: 14500, precioAnterior: 17500, categoria: 'parrilla', descripcion: '', imagen: '', disponible: false, borrador: true },
  { id: 'pechuga', nombre: 'Pechuga', precio: 15500, precioAnterior: 18500, categoria: 'parrilla', descripcion: '', imagen: '', disponible: false, borrador: true },
  { id: 'arepa-carne', nombre: 'Arepa con carne desmechada', precio: 12500, precioAnterior: null, categoria: 'arepas-patacones', descripcion: '', imagen: '', disponible: false, borrador: true },
  { id: 'hit-mango-500', nombre: 'Hit mango 500 ml', precio: 8000, precioAnterior: null, categoria: 'bebidas', descripcion: '', imagen: '', disponible: false, borrador: true }
];

/* Las 5 categorías, con el nombre comercial que fijó el director. */
export const CATEGORIAS = [
  { id: 'hamburguesas', nombre: 'Hamburguesas' },
  { id: 'mandinetas', nombre: 'Mandinetas y salchipapas' },
  { id: 'parrilla', nombre: 'Parrilla, carnes y picadas' },
  { id: 'arepas-patacones', nombre: 'Arepas y patacones' },
  { id: 'bebidas', nombre: 'Bebidas' }
];

/* Datos confirmados. Horarios y promociones siguen VACÍOS: no se inventan. */
export const CONFIGURACION = {
  nombre: 'BIG MAIK',
  moneda: 'COP',
  logo: 'assets/img/logo-big-maik.webp',
  logoAlterno: 'assets/img/logo-big-maik.png',
  whatsapp: '573022382875',
  direccion: 'Carrera 73 #20F-38, Zona Rosa, París, Bello',
  horario: [],
  promociones: []
};
