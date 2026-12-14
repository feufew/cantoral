/*
 * config.js — Configuración de la sincronización entre dispositivos.
 * Vea GUIA-CONFIGURACION.md.
 *
 * OPCIÓN RECOMENDADA: GitHub. Escriba su usuario de GitHub y el nombre del repositorio
 * donde publicó la app. Los cantos se guardarán en data/cantoral.json de ese repositorio.
 */
window.CANTORAL_CONFIG = {
  githubUser: 'erwin-coro',      // ej.: 'erwin-coro'
  githubRepo: 'cantoral',      // ej.: 'cantoral'
  githubBranch: 'main',

  // Alternativa (solo si no usa GitHub): Supabase. Vea supabase/setup.sql.
  supabaseUrl: '',
  supabaseAnonKey: '',

  editorUser: 'erwin',  // único usuario que puede crear y editar
  viewerUser: 'coro',   // usuario de solo lectura
};
