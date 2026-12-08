/* BIG MAIK · subida de fotografías a Cloudinary (BIG-006)
 *
 * Decisión de arquitectura del estándar KONFÍO ZINC: NUNCA Firebase Storage,
 * siempre Cloudinary. El plan del proyecto sigue siendo **Spark**.
 *
 *   Nube:    f07x0wga
 *   Preset:  menu-digital   (unsigned: no lleva secreto en el navegador)
 *   Endpoint: https://api.cloudinary.com/v1_1/f07x0wga/image/upload
 *
 * LÍMITES DEL PRESET, MEDIDOS el 6-dic-2026 contra el preset real:
 *   · Tamaño máximo ......... 10.485.760 bytes (10 MB). Con 11.536.563 B la
 *                             API responde «File size too large».
 *   · Formatos aceptados .... PNG, JPG y WEBP (probados, HTTP 200) y SVG.
 *   · Lo que no es imagen ... se rechaza con 400 «Invalid image file»,
 *                             aunque el navegador declare un tipo image/*.
 *   · La carpeta se puede fijar por petición con el campo `folder`.
 *
 * Aquí NO hay secretos: el preset es unsigned por diseño y lo único que puede
 * hacer con él cualquiera que lea el código es subir imágenes a esta nube.
 */

export const CLOUD = 'f07x0wga';
export const PRESET = 'menu-digital';
export const MAX_BYTES = 10485760;
export const FORMATOS = ['png', 'jpg', 'jpeg', 'webp', 'svg'];

const URL_SUBIDA = 'https://api.cloudinary.com/v1_1/' + CLOUD + '/image/upload';

export const kb = (bytes) => (Number(bytes) / 1024).toFixed(0) + ' KB';

/** Extensión declarada por el archivo, en minúsculas, sin punto. */
function extension(archivo) {
  const nombre = String(archivo && archivo.name ? archivo.name : '');
  const punto = nombre.lastIndexOf('.');
  return punto === -1 ? '' : nombre.slice(punto + 1).toLowerCase();
}

/** Comprobaciones ANTES de gastar una subida. Devuelve un mensaje o null. */
export function revisarArchivo(archivo) {
  if (!archivo) return 'Selecciona una imagen primero.';
  const ext = extension(archivo);
  const esImagen = /^image\//.test(archivo.type || '') || FORMATOS.indexOf(ext) !== -1;
  if (!esImagen) return 'El archivo debe ser una imagen (PNG, JPG, WEBP o SVG).';
  if (FORMATOS.indexOf(ext) === -1) return 'Formato no admitido: usa PNG, JPG, WEBP o SVG.';
  if (archivo.size > MAX_BYTES) {
    return 'La imagen pesa ' + kb(archivo.size) + ' y el máximo del preset es 10 MB.';
  }
  return null;
}

/** Añade transformaciones de entrega a una URL de Cloudinary. */
export function optimizar(url, ancho) {
  if (!url || url.indexOf('/upload/') === -1) return url;
  const t = 'f_auto,q_auto' + (ancho ? ',w_' + ancho + ',c_limit' : '');
  return url.replace('/upload/', '/upload/' + t + '/');
}

/**
 * Sube una imagen al preset unsigned.
 * Devuelve { ok:true, url, urlOptimizada, publicId, formato, bytes, ancho, alto }
 * o { ok:false, mensaje } con el motivo en español.
 */
export function subirFoto(archivo, opciones) {
  const opts = opciones || {};
  const problema = revisarArchivo(archivo);
  if (problema) return Promise.resolve({ ok: false, mensaje: problema });

  return new Promise((resolver) => {
    const datos = new FormData();
    datos.append('upload_preset', PRESET);
    if (opts.carpeta) datos.append('folder', opts.carpeta);
    datos.append('file', archivo, archivo.name);

    const xhr = new XMLHttpRequest();
    const inicio = Date.now();

    xhr.open('POST', URL_SUBIDA, true);

    if (typeof opts.onProgreso === 'function' && xhr.upload) {
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) opts.onProgreso(Math.round((e.loaded / e.total) * 100));
      };
    }

    xhr.onload = () => {
      let json = null;
      try { json = JSON.parse(xhr.responseText); } catch (e) { json = null; }
      if (xhr.status >= 200 && xhr.status < 300 && json && json.secure_url) {
        resolver({
          ok: true,
          url: json.secure_url,
          urlOptimizada: optimizar(json.secure_url, 800),
          publicId: json.public_id || '',
          formato: json.format || '',
          bytes: json.bytes || archivo.size,
          ancho: json.width || 0,
          alto: json.height || 0,
          ms: Date.now() - inicio
        });
        return;
      }
      const motivo = json && json.error && json.error.message
        ? json.error.message
        : ('La nube respondió ' + xhr.status + '.');
      resolver({ ok: false, mensaje: 'No se pudo subir la foto: ' + motivo });
    };

    xhr.onerror = () => resolver({ ok: false, mensaje: 'Sin conexión con Cloudinary. Revisa internet y reintenta.' });
    xhr.ontimeout = () => resolver({ ok: false, mensaje: 'La subida tardó demasiado. Reintenta con una imagen más ligera.' });
    xhr.timeout = 120000;

    xhr.send(datos);
  });
}
