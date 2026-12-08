/* BIG MAIK · configuración de Firebase — PROYECTO REAL (BIG-005, fase 1)
 *
 * Proyecto EXCLUSIVO de Big Maik, creado el 6-dic-2026:
 *   projectId: bigmaik-menu · projectNumber: 873774532616 · plan: Spark
 *   RTDB: bigmaik-menu-default-rtdb (us-central1) · App web: bigmaik-web
 *
 * Cero herencia de `el-titi-menu`: proyecto independiente, tal como decidió el
 * director en BIG-002.
 *
 * ⚠ SOBRE ESTAS CLAVES: la `apiKey` de una app web de Firebase es pública por
 * diseño (viaja en el navegador de cada visitante). NO es un secreto: lo que
 * protege los datos son las REGLAS de la Realtime Database, que hoy están en
 * modo bloqueado (lectura anónima → HTTP 401, medido).
 * Lo que NUNCA debe entrar en este repositorio es la cuenta de servicio
 * (`serviceAccount.json`), que sí es un secreto: vive fuera del repo.
 *
 * Pendiente recomendado: restringir la apiKey por referrer en Google Cloud
 * (solo konfiozinc.github.io y localhost) y, si el repo sigue público,
 * recordar la revisión de seguridad del 5-ene-2027.
 */
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBHjSIMCGiDlGK7V61fkXK1xGWB3YndTyI',
  authDomain: 'bigmaik-menu.firebaseapp.com',
  databaseURL: 'https://bigmaik-menu-default-rtdb.firebaseio.com',
  projectId: 'bigmaik-menu',
  storageBucket: 'bigmaik-menu.firebasestorage.app',
  messagingSenderId: '873774532616',
  appId: '1:873774532616:web:ad92a89c3d55f06a0f29bd'
};

/* true = hay proyecto real. OJO: en la fase 1 SOLO está configurado; el panel
   sigue con el acceso simulado y `db.js` sigue en localStorage, porque la
   conexión de la lógica es la FASE 2 (pendiente de autorización). */
export const CONFIGURADO = true;
