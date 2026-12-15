/*
 * sync.js — Sincronización entre dispositivos, sin librerías.
 *
 * Dos opciones (se elige en js/config.js):
 *  1) GitHub (recomendada): los cantos se guardan en el archivo data/cantoral.json
 *     del mismo repositorio donde se publica la app.
 *       - Todos LEEN el archivo público (sin cuenta).
 *       - Solo los dispositivos de Erwin ESCRIBEN, con un token de GitHub guardado en Ajustes.
 *  2) Supabase: tabla `items` (ver supabase/setup.sql) y clave de edición.
 *
 * Ambas exponen la misma interfaz: Cloud = { enabled, kind, pollMs, pullSince, push, checkKey }.
 * Cada elemento es { id, kind: 'song'|'setlist'|'celebrations', data, deleted, updated_at }.
 */
(function (root) {
  'use strict';
  const cfg = () => root.CANTORAL_CONFIG || {};
  const useGitHub = () => !!(cfg().githubUser && cfg().githubRepo);
  const useSupabase = () => !useGitHub() && !!(cfg().supabaseUrl && cfg().supabaseAnonKey);

  async function fail(r) {
    let msg = r.status + ' ' + r.statusText;
    try { const j = await r.json(); msg = j.message || j.hint || msg; } catch (e) { /* */ }
    const err = new Error(msg); err.status = r.status; return err;
  }

  /* ======================= GitHub ======================= */
  const GH = {
    api: () => (cfg().githubApi || 'https://api.github.com').replace(/\/+$/, ''),
    branch: () => cfg().githubBranch || 'main',
    path: () => cfg().githubDataPath || 'data/cantoral.json',
    repoUrl: () => `${GH.api()}/repos/${encodeURIComponent(cfg().githubUser)}/${encodeURIComponent(cfg().githubRepo)}`,
    rawBase: () => (cfg().githubRawBase || `https://raw.githubusercontent.com/${encodeURIComponent(cfg().githubUser)}/${encodeURIComponent(cfg().githubRepo)}/${encodeURIComponent(GH.branch())}/`).replace(/\/?$/, '/'),
    rawUrl: () => GH.rawBase() + GH.path(),
    headers: (token, extra) => Object.assign({ Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, token ? { Authorization: 'Bearer ' + token } : {}, extra || {}),

    encode(str) { return GH.encodeBytes(new TextEncoder().encode(str)); },
    encodeBytes(b) {
      let bin = '';
      for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
      return btoa(bin);
    },
    decode(b64) {
      const bin = atob(String(b64 || '').replace(/\s/g, ''));
      return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
    },
    parse(text) {
      if (!text || !text.trim()) return { items: [] };
      const j = JSON.parse(text);
      return { ...j, items: Array.isArray(j.items) ? j.items : [] };
    },

    /** Lee el archivo con la API (fresco, con sha para poder escribir). Requiere token. */
    async readWithApi(token) {
      const url = `${GH.repoUrl()}/contents/${GH.path()}?ref=${encodeURIComponent(GH.branch())}`;
      const r = await fetch(url, { headers: GH.headers(token), cache: 'no-store' });
      if (r.status === 404) return { sha: null, doc: { items: [] } };
      if (!r.ok) throw await fail(r);
      const meta = await r.json();
      let text;
      if (meta.content && meta.encoding === 'base64') text = GH.decode(meta.content);
      else { // archivo de más de 1 MB: se pide en bruto
        const r2 = await fetch(url, { headers: GH.headers(token, { Accept: 'application/vnd.github.raw+json' }), cache: 'no-store' });
        if (!r2.ok) throw await fail(r2);
        text = await r2.text();
      }
      return { sha: meta.sha, doc: GH.parse(text) };
    },

    /** Lee el archivo público (sin cuenta). Puede tener unos minutos de retraso por la caché de GitHub. */
    async readPublic() {
      const u = GH.rawUrl();
      const r = await fetch(u + (u.includes('?') ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store' });
      if (r.status === 404) return { items: [] };
      if (!r.ok) throw await fail(r);
      return GH.parse(await r.text());
    },

    async pullSince(since, token) {
      const doc = token ? (await GH.readWithApi(token)).doc : await GH.readPublic();
      return doc.items.filter((it) => !since || it.updated_at >= since).sort((a, b) => a.updated_at.localeCompare(b.updated_at) || a.id.localeCompare(b.id));
    },

    /** Mezcla los cambios con lo que hay en GitHub y guarda una nueva versión del archivo. */
    async push(items, token) {
      for (let attempt = 0; attempt < 4; attempt++) {
        const { sha, doc } = await GH.readWithApi(token);
        const map = new Map(doc.items.map((it) => [it.id, it]));
        // Marca de tiempo siempre creciente, aunque los relojes de los dispositivos no coincidan.
        let t = Math.max(Date.now(), ...doc.items.map((it) => Date.parse(it.updated_at) || 0));
        for (const it of items) {
          t += 1;
          map.set(it.id, { id: it.id, kind: it.kind, data: it.deleted ? null : it.data, deleted: !!it.deleted, updated_at: new Date(t).toISOString() });
        }
        const out = { app: 'cantoral-liturgico', format: 1, updated_at: new Date(t).toISOString(), items: [...map.values()].sort((a, b) => a.id.localeCompare(b.id)) };
        const body = { message: `Cantoral: ${items.length} cambio(s)`, content: GH.encode(JSON.stringify(out, null, 1)), branch: GH.branch() };
        if (sha) body.sha = sha;
        const r = await fetch(`${GH.repoUrl()}/contents/${GH.path()}`, { method: 'PUT', headers: GH.headers(token, { 'Content-Type': 'application/json' }), body: JSON.stringify(body) });
        if (r.ok) return;
        if (r.status === 409 || r.status === 422) { await new Promise((res) => setTimeout(res, 600 * (attempt + 1))); continue; } // otro dispositivo guardó a la vez: reintentar
        throw await fail(r);
      }
      throw new Error('No se pudo guardar en GitHub después de varios intentos');
    },

    /** sha actual de un archivo del repositorio (null si no existe). */
    async fileSha(path, token) {
      const r = await fetch(`${GH.repoUrl()}/contents/${path}?ref=${encodeURIComponent(GH.branch())}`, { headers: GH.headers(token), cache: 'no-store' });
      if (r.status === 404) return null;
      if (!r.ok) throw await fail(r);
      return (await r.json()).sha || null;
    },
    /** Sube (o reemplaza) un archivo binario, por ejemplo un documento de Word. */
    async putFile(path, b64, token) {
      const sha = await GH.fileSha(path, token);
      const body = { message: 'Cantoral: documento ' + path.split('/').pop(), content: b64, branch: GH.branch() };
      if (sha) body.sha = sha;
      const r = await fetch(`${GH.repoUrl()}/contents/${path}`, { method: 'PUT', headers: GH.headers(token, { 'Content-Type': 'application/json' }), body: JSON.stringify(body) });
      if (!r.ok) throw await fail(r);
    },
    /** Borra un archivo del repositorio (si no existe, no hace nada). */
    async deleteFile(path, token) {
      const sha = await GH.fileSha(path, token);
      if (!sha) return;
      const r = await fetch(`${GH.repoUrl()}/contents/${path}`, { method: 'DELETE', headers: GH.headers(token, { 'Content-Type': 'application/json' }), body: JSON.stringify({ message: 'Cantoral: borrar ' + path.split('/').pop(), sha, branch: GH.branch() }) });
      if (!r.ok && r.status !== 404) throw await fail(r);
    },

    /** El token es válido si tiene permiso de escritura en el repositorio. */
    /** Devuelve true si sirve; si no, un texto que explica qué le falta al token. */
    async checkKey(token) {
      if (!token) return 'Pegue el token primero.';
      if (!/^(github_pat_|ghp_)/.test(token)) return 'Eso no parece un token de GitHub: debe empezar con github_pat_. Cópielo otra vez con el botón de copiar.';
      const r = await fetch(GH.repoUrl(), { headers: GH.headers(token), cache: 'no-store' });
      if (r.status === 401) return 'GitHub no reconoce el token: está mal copiado, venció o fue borrado. Cree uno nuevo.';
      if (r.status === 403 || r.status === 404) return 'El token no tiene acceso al repositorio «' + cfg().githubRepo + '». Al crearlo elija «Only select repositories» y marque ese repositorio, y revise que sea de la cuenta ' + cfg().githubUser + '.';
      if (!r.ok) throw await fail(r);
      const j = await r.json();
      if (j.permissions && !j.permissions.push) return 'El token solo puede leer. Al crearlo, en «Repository permissions» → «Contents» elija «Read and write», y en «Repository access» elija «Only select repositories» → ' + cfg().githubRepo + '.';
      return true;
    },
  };

  /* ======================= Supabase ======================= */
  const SB = {
    base: () => cfg().supabaseUrl.replace(/\/+$/, '') + '/rest/v1/',
    async req(path, { method = 'GET', body, editKey, prefer } = {}) {
      const headers = { apikey: cfg().supabaseAnonKey, Authorization: 'Bearer ' + cfg().supabaseAnonKey };
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      if (editKey) headers['x-edit-key'] = editKey;
      if (prefer) headers.Prefer = prefer;
      const r = await fetch(SB.base() + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' });
      if (!r.ok) throw await fail(r);
      const t = await r.text();
      return t ? JSON.parse(t) : null;
    },
    async pullSince(since) {
      const out = []; const page = 500;
      for (let offset = 0; ; offset += page) {
        const q = `items?select=id,kind,data,deleted,updated_at&order=updated_at.asc,id.asc&limit=${page}&offset=${offset}` + (since ? `&updated_at=gte.${encodeURIComponent(since)}` : '');
        const rows = await SB.req(q); out.push(...rows);
        if (rows.length < page) break;
      }
      return out;
    },
    async push(items, editKey) {
      for (let i = 0; i < items.length; i += 200) await SB.req('items?on_conflict=id', { method: 'POST', body: items.slice(i, i + 200), editKey, prefer: 'resolution=merge-duplicates,return=minimal' });
    },
    checkKey: (editKey) => SB.req('rpc/is_editor', { method: 'POST', body: {}, editKey }).then((r) => r === true),
  };

  const impl = () => (useGitHub() ? GH : SB);
  root.Cloud = {
    enabled: () => useGitHub() || useSupabase(),
    kind: () => (useGitHub() ? 'github' : useSupabase() ? 'supabase' : 'none'),
    /** Identifica el origen de datos: si cambia, el dispositivo vuelve a sincronizar desde cero. */
    source: () => (useGitHub() ? 'gh:' + cfg().githubUser + '/' + cfg().githubRepo : useSupabase() ? 'sb:' + cfg().supabaseUrl : ''),
    /** Cada cuánto buscar cambios. Con GitHub, el coro consulta con menos frecuencia para no superar los límites de uso. */
    pollMs: (editor) => (useGitHub() && !editor ? 90000 : 20000),
    pullSince: (since, key) => impl().pullSince(since, key),
    push: (items, key) => impl().push(items, key),
    checkKey: (key) => impl().checkKey(key),
    /** Archivos (documentos): con GitHub van como archivos aparte; con Supabase, dentro del propio elemento. */
    supportsFiles: () => useGitHub(),
    putFile: (path, b64, key) => GH.putFile(path, b64, key),
    deleteFile: (path, key) => GH.deleteFile(path, key),
    fileUrl: (path) => GH.rawBase() + path,
    /** ArrayBuffer → base64 */
    b64: (buf) => GH.encodeBytes(new Uint8Array(buf)),
    unb64: (b64) => Uint8Array.from(atob(String(b64).replace(/\s/g, '')), (ch) => ch.charCodeAt(0)).buffer,
  };
})(self);
