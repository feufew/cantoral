/*
 * app.js — Interfaz del Cantoral Litúrgico (SPA sin dependencias, enrutado por #hash).
 */
(function () {
  'use strict';
  const M = window.Music, C = window.LitCal, DB = window.DB;

  /* ================= Catálogos ================= */
  const TIEMPOS = [
    ['adviento', 'Adviento', 'morado', 'Preparación a la venida del Señor'],
    ['navidad', 'Navidad', 'blanco', 'Natividad, Sagrada Familia, Epifanía, Bautismo'],
    ['ordinario', 'Tiempo Ordinario', 'verde', 'Domingos y ferias del año'],
    ['cuaresma', 'Cuaresma', 'morado', 'Desde el Miércoles de Ceniza'],
    ['semana-santa', 'Semana Santa', 'rojo', 'Domingo de Ramos y días santos'],
    ['triduo', 'Triduo Pascual', 'blanco', 'Jueves, Viernes y Vigilia Pascual'],
    ['pascua', 'Pascua', 'blanco', 'Cincuenta días de alegría pascual'],
    ['pentecostes', 'Pentecostés', 'rojo', 'Espíritu Santo'],
    ['solemnidades', 'Solemnidades', 'blanco', 'Trinidad, Corpus, Cristo Rey, etc.'],
    ['fiestas', 'Fiestas', 'blanco', 'Fiestas del Señor y de los santos'],
    ['memorias', 'Memorias', 'blanco', 'Memorias obligatorias y libres'],
    ['marianas', 'Celebraciones marianas', 'blanco', 'Virgen María'],
    ['santos', 'Celebraciones de santos', 'rojo', 'Apóstoles, mártires, santos'],
    ['especiales', 'Celebraciones especiales', 'blanco', 'Primeras comuniones, aniversarios, patronales'],
    ['sacramentos', 'Misas y sacramentos', 'blanco', 'Bautismo, confirmación, matrimonio, exequias'],
  ].map(([id, name, color, desc]) => ({ id, name, color, desc }));
  const TIEMPO = Object.fromEntries(TIEMPOS.map((t) => [t.id, t]));

  const MOMENTOS = [
    ['entrada', 'Entrada'], ['acto-penitencial', 'Acto penitencial'], ['kyrie', 'Kyrie (Señor, ten piedad)'], ['gloria', 'Gloria'],
    ['salmo', 'Salmo responsorial'], ['aleluya', 'Aleluya'], ['aclamacion-evangelio', 'Aclamación al Evangelio'], ['ofertorio', 'Ofertorio'],
    ['santo', 'Santo'], ['aclamacion-memorial', 'Aclamación memorial'], ['padre-nuestro', 'Padre Nuestro'], ['cordero', 'Cordero de Dios'],
    ['comunion', 'Comunión'], ['accion-gracias', 'Acción de gracias'], ['meditacion', 'Meditación'], ['salida', 'Salida'],
    ['adoracion', 'Adoración eucarística'], ['exposicion', 'Exposición del Santísimo'], ['reserva', 'Reserva'],
    ['bautismo', 'Bautismo'], ['confirmacion', 'Confirmación'], ['matrimonio', 'Matrimonio'], ['exequias', 'Exequias'],
    ['otros', 'Otros sacramentos y celebraciones'],
  ].map(([id, name]) => ({ id, name }));
  const MOMENTO = Object.fromEntries(MOMENTOS.map((m) => [m.id, m]));
  const MASS_ORDER = ['entrada', 'acto-penitencial', 'kyrie', 'gloria', 'salmo', 'aleluya', 'aclamacion-evangelio', 'ofertorio', 'santo', 'aclamacion-memorial', 'padre-nuestro', 'cordero', 'comunion', 'accion-gracias', 'salida'];
  const SOURCES = { 'dominio-publico': 'Dominio público', 'texto-liturgico': 'Texto litúrgico oficial', autorizada: 'Uso autorizado', usuario: 'Aportada por el usuario' };
  const COLOR_VAR = { morado: 'var(--c-morado)', blanco: 'var(--c-blanco)', verde: 'var(--c-verde)', rojo: 'var(--c-rojo)', rosa: 'var(--c-rosa)', negro: 'var(--c-negro)' };
  const COLOR_NAME = { morado: 'Morado', blanco: 'Blanco', verde: 'Verde', rojo: 'Rojo', rosa: 'Rosa', negro: 'Negro' };
  const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const DEFAULT_SETTINGS = {
    theme: 'dark', notation: 'american', fontSize: 20, tuning: 'standard', showDiagrams: false, mode: 'chords',
    epiphanySunday: true, ascensionSunday: true, corpusSunday: true, ecuador: true,
    readingsTemplate: 'https://www.vaticannews.va/es/evangelio-de-hoy/{yyyy}/{mm}/{dd}.html',
  };

  /* ================= Estado ================= */
  const S = { songs: [], byId: new Map(), setlists: [], docs: [], settings: { ...DEFAULT_SETTINGS }, celebrations: [], cleanup: [], cal: null };

  /* ================= Utilidades ================= */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const view = () => $('#view');
  const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const fmtDate = (k, opts) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('es-EC', opts || { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); };
  const fmtTs = (ts) => (ts ? new Date(ts).toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
  const list = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
  const uniq = (a) => [...new Set(a)];
  /** Audio del canto: de este dispositivo o descargado de GitHub (y guardado para escucharlo sin internet). */
  async function getAudioUrl(s) {
    const a = s.audio; if (!a) throw new Error('Este canto no tiene audio');
    let f = await DB.getKV('audiofile:' + s.id, null);
    if (!(f && f.buf && f.path === a.path) && !(f && f.buf && !navigator.onLine)) {
      if (!(isRepoPath(a.path) && Cloud.enabled() && Cloud.supportsFiles())) throw new Error('El audio no está en este dispositivo.');
      if (!navigator.onLine) throw new Error('Sin conexión: este audio todavía no se guardó en este dispositivo. Se guardará solo la próxima vez que haya internet.');
      let r; try { r = await fetch(Cloud.fileUrl(a.path), { cache: 'no-store' }); } catch (e) {
        if (f && f.buf) r = null; else throw new Error('Sin conexión: este audio todavía no se guardó en este dispositivo.');
      }
      if (!r) { /* sin red: se usa el audio guardado */ } else {
      if (!r.ok) throw new Error(r.status === 404 ? 'El audio todavía se está publicando. Intente de nuevo en unos minutos.' : 'No se pudo descargar el audio (' + r.status + ')');
      f = { path: a.path, buf: await r.arrayBuffer(), type: a.type };
      await DB.setKV('audiofile:' + s.id, f);
      }
    }
    if (S.audioUrl) URL.revokeObjectURL(S.audioUrl);
    S.audioUrl = URL.createObjectURL(new Blob([f.buf], { type: a.type || 'audio/mpeg' }));
    return S.audioUrl;
  }
  /** Reproductor propio (sin anuncios), fijo abajo: sigue sonando mientras se lee la letra. Con velocidad para ensayar. */
  async function openAudio(s) {
    let dock = $('#playerDock');
    if (!dock) { dock = document.createElement('div'); dock.id = 'playerDock'; dock.setAttribute('role', 'region'); dock.setAttribute('aria-label', 'Reproductor'); document.body.appendChild(dock); }
    dock.className = 'player-dock audio';
    dock.innerHTML = `<div class="pd-head"><span class="pd-title">🎵 ${esc(s.title)}</span>
        <select id="pdRate" title="Velocidad" aria-label="Velocidad"><option value="0.75">0,75×</option><option value="0.9">0,9×</option><option value="1" selected>1×</option><option value="1.1">1,1×</option><option value="1.25">1,25×</option></select>
        <button class="icon-btn small" id="pdClose" title="Cerrar el reproductor">✕</button></div>
      <p class="small muted pd-msg">Cargando audio…</p><audio controls preload="auto"></audio>`;
    document.body.classList.add('has-player');
    const au = dock.querySelector('audio');
    $('#pdClose').onclick = () => { au.pause(); dock.remove(); document.body.classList.remove('has-player'); };
    $('#pdRate').onchange = (e) => { au.playbackRate = Number(e.target.value); };
    try {
      au.src = await getAudioUrl(s);
      dock.querySelector('.pd-msg').remove();
      au.play().catch(() => {});
    } catch (e) { dock.querySelector('.pd-msg').textContent = e.message; au.hidden = true; }
  }
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2200); }
  function download(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type || 'application/json' }));
    a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function modal(html, mount) {
    const m = $('#modal'); const box = $('.modal-box', m);
    box.innerHTML = html; m.hidden = false;
    const close = () => { m.hidden = true; box.innerHTML = ''; };
    m.onclick = (e) => { if (e.target === m || e.target.closest('[data-close]')) close(); };
    if (mount) mount(box, close);
    return close;
  }
  const calOpts = () => ({ epiphanySunday: S.settings.epiphanySunday, ascensionSunday: S.settings.ascensionSunday, corpusSunday: S.settings.corpusSunday, ecuador: S.settings.ecuador });
  const getDay = (k) => C.getDay(k, calOpts(), S.celebrations);

  /* ================= Datos ================= */
  function indexSong(s) {
    s._lyr = M.lyricsOnly(s.lyrics);
    s._hay = M.normalize([s.title, s._lyr, s.author, s.composer, (s.tags || []).join(' '), (s.celebraciones || []).join(' '),
      (s.tiempos || []).map((t) => TIEMPO[t] ? TIEMPO[t].name : t).join(' '), (s.momentos || []).map((m) => MOMENTO[m] ? MOMENTO[m].name : m).join(' '),
      (s.instruments || []).join(' '), s.key, s.rhythm, s.notes].join(' '));
    s._title = M.normalize(s.title);
    return s;
  }
  const clean = (s) => { const o = {}; Object.keys(s).forEach((k) => { if (k[0] !== '_') o[k] = s[k]; }); return o; };
  function newSong(data) {
    const now = Date.now();
    return Object.assign({ id: DB.uid(), title: '', lyrics: '', author: '', composer: '', tiempos: [], celebraciones: [], momentos: [], key: '', chordsNote: '', rhythm: '', timeSignature: '4/4', bpm: 80, capo: 0, instruments: [], notes: '', tags: [], source: 'usuario', sourceUrl: '', favorite: false, prefs: null, createdAt: now, updatedAt: now }, data);
  }
  /* ---------- Usuarios (sin contraseña) ---------- */
  const CFG = window.CANTORAL_CONFIG || {};
  // Usuarios que pueden crear y editar (config.js: editorUsers). «editorUser» se mantiene por compatibilidad.
  const EDITORS = uniq([].concat(CFG.editorUsers || [], CFG.editorUser || [], CFG.editorUsers || CFG.editorUser ? [] : ['erwin']).map((x) => String(x).trim().toLowerCase()).filter(Boolean));
  const EDITOR = EDITORS[0];
  const EDITOR_NAMES = EDITORS.map((x) => '«' + x + '»').join(' o ');
  const VIEWER = (CFG.viewerUser || 'coro').toLowerCase();
  const isEditor = () => EDITORS.includes(S.user);
  function guardEditor() { if (isEditor()) return true; toast('Solo ' + EDITOR_NAMES + ' pueden hacer cambios'); return false; }

  async function saveSong(s, touch = true, extra) {
    if (!guardEditor()) return s;
    if (touch) s.updatedAt = Date.now();
    indexSong(s);
    await DB.put('songs', clean(s));
    if (!S.byId.has(s.id)) S.songs.push(s);
    S.byId.set(s.id, s);
    Sync.queue('song', s.id, clean(s), extra);
    return s;
  }
  async function deleteSong(id) {
    if (!guardEditor()) return;
    const old = S.byId.get(id);
    await DB.del('songs', id); await DB.del('kv', 'audiofile:' + id);
    S.songs = S.songs.filter((s) => s.id !== id); S.byId.delete(id);
    Sync.queue('song', id, null, { oldPath: old && old.audio && isRepoPath(old.audio.path) ? old.audio.path : null });
    for (const sl of S.setlists) {
      const before = sl.items.length; sl.items = sl.items.filter((i) => i.songId !== id);
      if (sl.items.length !== before) { await DB.put('setlists', sl); Sync.queue('setlist', sl.id, sl); }
    }
  }
  async function saveSetlist(sl) {
    if (!guardEditor()) return sl;
    sl.updatedAt = Date.now(); await DB.put('setlists', sl);
    if (!S.setlists.find((x) => x.id === sl.id)) S.setlists.push(sl);
    Sync.queue('setlist', sl.id, sl);
    return sl;
  }
  async function deleteSetlist(id) {
    if (!guardEditor()) return;
    await DB.del('setlists', id); S.setlists = S.setlists.filter((x) => x.id !== id); Sync.queue('setlist', id, null);
  }
  async function saveCelebrations() {
    if (!guardEditor()) return;
    await DB.setKV('celebrations', S.celebrations); Sync.queue('celebrations', 'celebrations', { list: S.celebrations });
  }
  /* ---------- Documentos de Word ---------- */
  const isRepoPath = (p) => typeof p === 'string' && p.startsWith('data/');
  async function saveDoc(meta, buf) {
    if (!guardEditor()) return;
    const now = Date.now(); meta.updatedAt = now; meta.createdAt = meta.createdAt || now;
    let oldPath = null;
    if (buf) {
      oldPath = meta.path || null;
      meta.path = Cloud.enabled() && Cloud.supportsFiles() ? `data/docs/${meta.id}-${now}.docx` : 'local-' + now;
      meta.size = buf.byteLength;
      await DB.setKV('docfile:' + meta.id, { path: meta.path, buf });
    }
    const i = S.docs.findIndex((x) => x.id === meta.id); if (i >= 0) S.docs[i] = meta; else S.docs.push(meta);
    await DB.setKV('docs', S.docs);
    Sync.queue('doc', meta.id, meta, { upload: !!buf, oldPath: isRepoPath(oldPath) ? oldPath : null });
  }
  async function deleteDoc(id) {
    if (!guardEditor()) return;
    const d = S.docs.find((x) => x.id === id);
    S.docs = S.docs.filter((x) => x.id !== id);
    await DB.setKV('docs', S.docs); await DB.del('kv', 'docfile:' + id);
    Sync.queue('doc', id, null, { oldPath: d && isRepoPath(d.path) ? d.path : null });
  }
  /** Devuelve el archivo .docx (ArrayBuffer): de este dispositivo o descargándolo de GitHub. */
  async function getDocFile(d) {
    const f = await DB.getKV('docfile:' + d.id, null);
    if (f && f.buf && f.path === d.path) return f.buf;
    if (isRepoPath(d.path) && Cloud.enabled() && Cloud.supportsFiles()) {
      if (!navigator.onLine && f && f.buf) return f.buf;
      let r; try { r = await fetch(Cloud.fileUrl(d.path), { cache: 'no-store' }); } catch (e) {
        if (f && f.buf) return f.buf;
        throw new Error('Sin conexión: este documento todavía no se guardó en este dispositivo. Se guardará solo la próxima vez que haya internet.');
      }
      if (!r.ok) throw new Error(r.status === 404 ? 'El documento todavía se está publicando. Intente de nuevo en unos minutos.' : 'No se pudo descargar el documento (' + r.status + ')');
      const buf = await r.arrayBuffer();
      await DB.setKV('docfile:' + d.id, { path: d.path, buf });
      return buf;
    }
    if (f && f.buf) return f.buf;
    throw new Error('Este documento no está disponible en este dispositivo. Revise la conexión a internet.');
  }
  const saveSettings = () => DB.setKV('settings', S.settings);
  const isFav = (id) => S.favs.has(id);
  async function toggleFav(id) { if (S.favs.has(id)) S.favs.delete(id); else S.favs.add(id); await DB.setKV('favorites', [...S.favs]); return S.favs.has(id); }

  /* ---------- Sincronización con la nube ---------- */
  const Sync = {
    status: 'off', lastAt: null, timer: 0, pulling: false, editKey: '',
    async init() {
      this.editKey = await DB.getKV('editKey', '');
      this.outbox = await DB.getKV('outbox', {});
      if (!Cloud.enabled()) { this.setStatus('off'); return; }
      await this.pull();
      if (isEditor()) this.flush();
      setInterval(() => { if (document.visibilityState === 'visible') { this.pull(); if (isEditor()) this.flush(); } }, Cloud.pollMs(isEditor()));
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this.pull(); });
      window.addEventListener('online', () => { this.pull(); if (isEditor()) this.flush(); });
    },
    setStatus(st, extra) {
      this.status = st;
      const el = $('#syncState'); if (!el) return;
      const txt = { off: 'Solo en este dispositivo (nube no configurada)', ok: 'Sincronizado' + (this.lastAt ? ' · ' + this.lastAt.toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' }) : ''), busy: 'Sincronizando…', offline: 'Sin conexión: se usarán los datos guardados', pending: 'Cambios pendientes de publicar', nokey: (Cloud.kind() === 'github' ? 'Falta el token de GitHub' : 'Falta la clave de edición') + ' (Ajustes): los cambios no se publican', error: 'Error de sincronización' }[st];
      el.textContent = '☁ ' + txt + (extra ? ': ' + extra : '');
      el.dataset.st = st;
    },
    queue(kind, id, data, extra) {
      if (!Cloud.enabled()) return;
      const prev = this.outbox[id];
      const it = { id, kind, data: data || {}, deleted: !data };
      if (kind === 'doc' || kind === 'song') {
        it.upload = !!data && (!!(extra && extra.upload) || !!(prev && prev.upload));
        const olds = [].concat((prev && prev.oldPaths) || [], extra && extra.oldPath ? [extra.oldPath] : []);
        if (olds.length) it.oldPaths = olds;
      }
      this.outbox[id] = it;
      DB.setKV('outbox', this.outbox);
      clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), 700);
    },
    async flush() {
      const items = Object.values(this.outbox || {});
      if (!Cloud.enabled() || !items.length) return;
      if (!this.editKey) { this.setStatus('nokey'); return; }
      if (!navigator.onLine) { this.setStatus('pending'); return; }
      if (this.flushing) return;
      this.flushing = true;
      try {
        this.setStatus('busy');
        const send = [];
        for (const it of items) {
          let data = it.data;
          if (it.kind === 'doc' && !it.deleted) {
            if (Cloud.supportsFiles() && !isRepoPath(data.path)) { // documento creado antes de conectar GitHub
              data = { ...data, path: `data/docs/${it.id}-${data.updatedAt || Date.now()}.docx` }; it.data = data; it.upload = true;
              const f = await DB.getKV('docfile:' + it.id, null); if (f) { f.path = data.path; await DB.setKV('docfile:' + it.id, f); }
              const i = S.docs.findIndex((x) => x.id === it.id); if (i >= 0) { S.docs[i] = data; await DB.setKV('docs', S.docs); }
            }
            if (it.upload && !it.uploaded) {
              const f = await DB.getKV('docfile:' + it.id, null);
              if (f && f.buf) {
                if (Cloud.supportsFiles()) { await Cloud.putFile(data.path, Cloud.b64(f.buf), this.editKey); it.uploaded = true; }
                else data = { ...data, b64: Cloud.b64(f.buf) };
              }
            }
          }
          if (it.kind === 'song' && !it.deleted && it.upload && !it.uploaded && data.audio && isRepoPath(data.audio.path) && Cloud.supportsFiles()) {
            const f = await DB.getKV('audiofile:' + it.id, null);
            if (f && f.buf && f.path === data.audio.path) { await Cloud.putFile(data.audio.path, Cloud.b64(f.buf), this.editKey); it.uploaded = true; }
          }
          const keepPath = data && (data.path || (data.audio && data.audio.path));
          if ((it.kind === 'doc' || it.kind === 'song') && Cloud.supportsFiles()) for (const p of it.oldPaths || []) if (p !== keepPath) await Cloud.deleteFile(p, this.editKey).catch(() => {});
          send.push({ id: it.id, kind: it.kind, data: it.deleted ? {} : data, deleted: it.deleted });
        }
        await Cloud.push(send, this.editKey);
        items.forEach((it) => { if (this.outbox[it.id] === it) delete this.outbox[it.id]; });
        await DB.setKV('outbox', this.outbox);
        this.lastAt = new Date(); this.setStatus(Object.keys(this.outbox).length ? 'pending' : 'ok');
      } catch (e) {
        this.setStatus(e.status === 401 || e.status === 403 || /row-level security/i.test(e.message) ? 'nokey' : (navigator.onLine ? 'error' : 'pending'), e.status ? e.message : '');
      } finally { this.flushing = false; }
    },
    /** Guarda en este dispositivo los documentos y audios que aún no tiene, para abrirlos sin internet. */
    async prefetchFiles() {
      if (this.prefetching || !Cloud.enabled() || !Cloud.supportsFiles() || !navigator.onLine) return;
      this.prefetching = true; this.have = this.have || new Set();
      try {
        const want = [...S.docs.filter((d) => isRepoPath(d.path)).map((d) => ['docfile:' + d.id, d.path]),
          ...S.songs.filter((s) => s.audio && isRepoPath(s.audio.path)).map((s) => ['audiofile:' + s.id, s.audio.path, s.audio.type])];
        for (const [key, path, type] of want) {
          if (!navigator.onLine) break;
          if (this.have.has(key + '|' + path)) continue;
          const f = await DB.getKV(key, null);
          if (f && f.buf && f.path === path) { this.have.add(key + '|' + path); continue; }
          try {
            const r = await fetch(Cloud.fileUrl(path), { cache: 'no-store' });
            if (!r.ok) continue; // todavía publicándose: se intenta en la próxima sincronización
            const o = { path, buf: await r.arrayBuffer() }; if (type) o.type = type;
            await DB.setKV(key, o); this.have.add(key + '|' + path);
          } catch (e) { /* sin red: se intenta después */ }
        }
      } finally { this.prefetching = false; }
    },
    /** Descarga los cambios publicados por Erwin y los aplica en este dispositivo. */
    async pull() {
      if (!Cloud.enabled() || this.pulling) return;
      if (!navigator.onLine) { this.setStatus('offline'); return; }
      this.pulling = true;
      try {
        if (this.status !== 'ok') this.setStatus('busy');
        const since = await DB.getKV('lastSync:' + Cloud.source(), '');
        // Erwin (con su clave/token) lee directamente de la API: siempre lo más reciente.
        const rows = await Cloud.pullSince(since, isEditor() ? this.editKey : '');
        let changed = false, docsChanged = false;
        // Primera sincronización del coro: este dispositivo pasa a ser copia exacta de la nube.
        if (!since && !isEditor() && rows.length) {
          await DB.clear('songs'); await DB.clear('setlists'); S.songs = []; S.byId = new Map(); S.setlists = []; S.docs = []; await DB.setKV('docs', []); changed = true;
        }
        for (const r of rows) {
          if (this.outbox[r.id]) continue; // hay un cambio local más nuevo pendiente de subir
          if (r.kind === 'song') {
            if (r.deleted) { if (S.byId.has(r.id)) { await DB.del('songs', r.id); await DB.del('kv', 'audiofile:' + r.id); S.songs = S.songs.filter((s) => s.id !== r.id); S.byId.delete(r.id); changed = true; } continue; }
            const cur = S.byId.get(r.id);
            if (cur && cur.updatedAt === r.data.updatedAt && cur.lyrics === r.data.lyrics && cur.title === r.data.title) continue;
            const s = indexSong(Object.assign({}, r.data));
            await DB.put('songs', clean(s));
            if (cur) S.songs[S.songs.indexOf(cur)] = s; else S.songs.push(s);
            S.byId.set(s.id, s); changed = true;
          } else if (r.kind === 'setlist') {
            const i = S.setlists.findIndex((x) => x.id === r.id);
            if (r.deleted) { if (i >= 0) { await DB.del('setlists', r.id); S.setlists.splice(i, 1); changed = true; } continue; }
            if (i >= 0 && JSON.stringify(S.setlists[i]) === JSON.stringify(r.data)) continue;
            await DB.put('setlists', r.data);
            if (i >= 0) S.setlists[i] = r.data; else S.setlists.push(r.data);
            changed = true;
          } else if (r.kind === 'doc') {
            const i = S.docs.findIndex((x) => x.id === r.id);
            if (r.deleted) { if (i >= 0) { S.docs.splice(i, 1); await DB.del('kv', 'docfile:' + r.id); docsChanged = changed = true; } continue; }
            const meta = Object.assign({}, r.data); const b64 = meta.b64; delete meta.b64;
            if (i >= 0 && JSON.stringify(S.docs[i]) === JSON.stringify(meta)) continue;
            if (b64) await DB.setKV('docfile:' + r.id, { path: meta.path, buf: Cloud.unb64(b64) });
            if (i >= 0) S.docs[i] = meta; else S.docs.push(meta);
            docsChanged = changed = true;
          } else if (r.kind === 'celebrations' && !r.deleted) {
            S.celebrations = (r.data && r.data.list) || []; await DB.setKV('celebrations', S.celebrations); changed = true;
          }
        }
        if (docsChanged) await DB.setKV('docs', S.docs);
        if (rows.length) await DB.setKV('lastSync:' + Cloud.source(), rows[rows.length - 1].updated_at);
        this.lastAt = new Date();
        this.setStatus(Object.keys(this.outbox).length ? (this.editKey ? 'pending' : 'nokey') : 'ok');
        if (changed) onRemoteChange();
        this.prefetchFiles();
      } catch (e) {
        this.setStatus(navigator.onLine ? 'error' : 'offline', e.status ? e.message : '');
      } finally { this.pulling = false; }
    },
    /** Compara los cambios sin publicar con lo publicado: [{ it, row, name, kindName, lost }]. No modifica nada. */
    async pendingInfo() {
      const rows = await Cloud.pullSince('', isEditor() ? this.editKey : '');
      if (!rows.length) throw new Error('no se pudo leer lo publicado');
      const pub = new Map(rows.filter((r) => !r.deleted && r.data).map((r) => [r.id, r]));
      const KN = { song: 'Canto', setlist: 'Repertorio', doc: 'Documento', celebrations: 'Celebraciones propias' };
      return Object.values(this.outbox).map((it) => {
        const row = pub.get(it.id) || null; const d = it.deleted ? (row && row.data) || {} : it.data || {};
        return { it, row, kindName: KN[it.kind] || it.kind, name: d.title || d.name || '', lost: !row && !it.deleted };
      });
    },
    /** Quita los cambios sin publicar y deja esos elementos como están publicados (info viene de pendingInfo). */
    async discard(info) {
      if (this.flushing || this.pulling) throw new Error('se está sincronizando, intente en unos segundos');
      clearTimeout(this.timer); this.pulling = true;
      try {
        for (const { it, row } of info) {
          if (this.outbox[it.id] !== it) continue; // cambió mientras se confirmaba: no se toca
          const id = it.id;
          if (it.kind === 'song') {
            const cur = S.byId.get(id); const s = row ? indexSong(Object.assign({}, row.data)) : null;
            if (s) await DB.put('songs', clean(s)); else await DB.del('songs', id);
            const f = await DB.getKV('audiofile:' + id, null);
            if (f && !(s && s.audio && s.audio.path === f.path)) await DB.del('kv', 'audiofile:' + id);
            S.songs = S.songs.filter((x) => x !== cur); S.byId.delete(id);
            if (s) { S.songs.push(s); S.byId.set(id, s); }
          } else if (it.kind === 'setlist') {
            if (row) await DB.put('setlists', row.data); else await DB.del('setlists', id);
            S.setlists = S.setlists.filter((x) => x.id !== id); if (row) S.setlists.push(row.data);
          } else if (it.kind === 'doc') {
            const meta = row ? Object.assign({}, row.data) : null; const b64 = meta && meta.b64; if (meta) delete meta.b64;
            const f = await DB.getKV('docfile:' + id, null);
            if (b64) await DB.setKV('docfile:' + id, { path: meta.path, buf: Cloud.unb64(b64) });
            else if (f && !(meta && meta.path === f.path)) await DB.del('kv', 'docfile:' + id);
            S.docs = S.docs.filter((x) => x.id !== id); if (meta) S.docs.push(meta);
            await DB.setKV('docs', S.docs);
          } else if (it.kind === 'celebrations') {
            S.celebrations = (row && row.data.list) || []; await DB.setKV('celebrations', S.celebrations);
          }
          delete this.outbox[id]; await DB.setKV('outbox', this.outbox);
        }
      } finally { this.pulling = false; }
      await this.pull();
    },
    /** Publica toda la biblioteca de este dispositivo (útil la primera vez). */
    async publishAll() {
      S.songs.forEach((s) => { this.outbox[s.id] = { id: s.id, kind: 'song', data: clean(s), deleted: false }; });
      S.setlists.forEach((sl) => { this.outbox[sl.id] = { id: sl.id, kind: 'setlist', data: sl, deleted: false }; });
      this.outbox.celebrations = { id: 'celebrations', kind: 'celebrations', data: { list: S.celebrations }, deleted: false };
      S.docs.forEach((d) => { this.outbox[d.id] = { id: d.id, kind: 'doc', data: d, deleted: false, upload: true }; });
      await DB.setKV('outbox', this.outbox);
      await this.flush();
      return !Object.keys(this.outbox).length;
    },
  };
  /** Cuando llegan cambios de la nube, se refresca la pantalla actual (salvo en el editor). */
  function onRemoteChange() {
    applyTheme();
    const r = location.hash.slice(2).split(/[/?]/)[0] || 'inicio';
    if (['editar', 'importar', 'ajustes'].includes(r) || document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    const y = window.scrollY; route(true); window.scrollTo(0, y);
    toast('Se recibieron cambios del cantoral');
  }

  async function load() {
    S.settings = Object.assign({ ...DEFAULT_SETTINGS }, await DB.getKV('settings', {}));
    S.celebrations = await DB.getKV('celebrations', []);
    let songs = await DB.all('songs');
    S.setlists = await DB.all('setlists');
    S.docs = await DB.getKV('docs', []);
    let favs = await DB.getKV('favorites', null);
    if (!favs) favs = songs.filter((s) => s.favorite).map((s) => s.id); // migración de favoritos antiguos
    S.favs = new Set(favs);
    const seededVer = await DB.getKV('seedVersion', (await DB.getKV('seeded', false)) ? 1 : 0);
    if (seededVer < window.SEED_VERSION) {
      // Actualiza la biblioteca inicial: retira cantos antiguos NO modificados por el usuario y agrega los nuevos.
      if (seededVer > 0) {
        const retired = new Set(window.SEED_RETIRED.map(M.normalize));
        const gone = new Set();
        for (const s of songs) if (retired.has(M.normalize(s.title)) && s.updatedAt === s.createdAt) { await DB.del('songs', s.id); gone.add(s.id); }
        songs = songs.filter((s) => !gone.has(s.id));
        for (const sl of S.setlists) { const n = sl.items.length; sl.items = sl.items.filter((i) => !gone.has(i.songId)); if (sl.items.length !== n) await DB.put('setlists', sl); }
      }
      const have = new Set(songs.map((s) => M.normalize(s.title)));
      const added = window.SEED_SONGS.filter((d) => !have.has(M.normalize(d.title))).map((d) => newSong({ ...d, id: 'seed-' + fileName(d.title) }));
      if (added.length) await DB.bulkPut('songs', added);
      songs = songs.concat(added);
      await DB.setKV('seeded', true);
      await DB.setKV('seedVersion', window.SEED_VERSION);
    }
    S.songs = songs.map(indexSong);
    S.byId = new Map(S.songs.map((s) => [s.id, s]));
  }

  /* ================= Búsqueda ================= */
  function search(q, f = {}) {
    const toks = M.normalize(q).split(' ').filter(Boolean);
    let res = S.songs.filter((s) => {
      if (f.tiempo && !(s.tiempos || []).includes(f.tiempo)) return false;
      if (f.momento && !(s.momentos || []).includes(f.momento)) return false;
      if (f.key && keyLabel(s.key) !== f.key) return false;
      if (f.instrument && !(s.instruments || []).map(M.normalize).includes(M.normalize(f.instrument))) return false;
      if (f.tag && !(s.tags || []).map(M.normalize).includes(M.normalize(f.tag))) return false;
      if (f.person && !M.normalize(s.author + ' ' + s.composer).includes(M.normalize(f.person))) return false;
      if (f.celebration && !(s.celebraciones || []).includes(f.celebration)) return false;
      if (f.fav && !isFav(s.id)) return false;
      if (f.source && s.source !== f.source) return false;
      return toks.every((t) => s._hay.includes(t));
    });
    const score = (s) => (toks.length ? toks.reduce((a, t) => a + (s._title.includes(t) ? 10 : 0) + (s._title.startsWith(t) ? 5 : 0), 0) : 0);
    const sort = f.sort || 'relevancia';
    res.sort((a, b) => sort === 'recientes' ? b.updatedAt - a.updatedAt : sort === 'tono' ? (keyLabel(a.key) || '~').localeCompare(keyLabel(b.key) || '~') || a.title.localeCompare(b.title, 'es') :
      (score(b) - score(a)) || a.title.localeCompare(b.title, 'es'));
    return res;
  }
  const keyLabel = (k) => { const p = M.parseKey(k || ''); return p ? M.keyName(p, S.settings.notation) : ''; };
  function snippet(s, q) {
    const toks = M.normalize(q).split(' ').filter(Boolean);
    if (!toks.length) return '';
    const line = s._lyr.split('\n').find((l) => toks.some((t) => M.normalize(l).includes(t)));
    return line && !toks.every((t) => s._title.includes(t)) ? '«' + line.slice(0, 90) + '»' : '';
  }
  function songItem(s, q) {
    const tiempos = (s.tiempos || []).slice(0, 3).map((t) => TIEMPO[t] ? TIEMPO[t].name : t).join(' · ');
    const moms = (s.momentos || []).slice(0, 3).map((m) => MOMENTO[m] ? MOMENTO[m].name : m).join(', ');
    const snip = q ? snippet(s, q) : '';
    return `<a class="song-item" href="#/cancion/${s.id}">
      <div class="body"><div class="t">${isFav(s.id) ? '<span class="fav">★</span> ' : ''}${esc(s.title)}</div>
      <div class="meta">${esc(snip || [s.author, tiempos, moms].filter(Boolean).join(' — '))}</div></div>
      <span class="key">${esc(keyLabel(s.key))}</span></a>`;
  }

  /* ================= Recomendaciones litúrgicas ================= */
  function recommend(day) {
    const want = new Set();
    const season = day.season;
    want.add(season === 'semana-santa' ? 'semana-santa' : season);
    if (day.key === 'pentecostes') want.add('pentecostes');
    if (day.type === 'mariana') want.add('marianas');
    if (day.type === 'santo') want.add('santos');
    if (/Solemnidad/.test(day.rankLabel)) want.add('solemnidades');
    if (/Fiesta/.test(day.rankLabel)) want.add('fiestas');
    if (/Memoria/.test(day.rankLabel)) want.add('memorias');
    const noGloria = (season === 'adviento' || season === 'cuaresma' || season === 'semana-santa') && !/Solemnidad|Fiesta/.test(day.rankLabel);
    const noAleluya = season === 'cuaresma' || season === 'semana-santa' || (season === 'triduo' && day.key !== 'vigilia');
    const celeb = M.normalize(day.celebration.replace(' (trasladada)', ''));
    const scored = S.songs.map((s) => {
      let sc = 0;
      (s.tiempos || []).forEach((t) => { if (want.has(t)) sc += t === season ? 4 : 3; });
      if ((s.celebraciones || []).some((c) => M.normalize(c) === celeb)) sc += 8;
      if (noAleluya && /aleluya|alleluia/.test(M.normalize(s.title + ' ' + s._lyr))) sc = 0;
      return { s, sc };
    }).filter((x) => x.sc > 0).sort((a, b) => b.sc - a.sc);
    const by = {};
    MOMENTOS.forEach((m) => {
      if (noGloria && m.id === 'gloria') return;
      if (noAleluya && m.id === 'aleluya') return;
      const items = scored.filter((x) => (x.s.momentos || []).includes(m.id)).map((x) => x.s);
      if (items.length) by[m.id] = items;
    });
    return { by, notes: [noGloria ? 'No se dice el Gloria en este día.' : '', noAleluya ? 'No se canta el Aleluya en este tiempo: use otra aclamación al Evangelio.' : ''].filter(Boolean) };
  }
  function recommendHTML(day, limit = 3) {
    const { by, notes } = recommend(day);
    const keys = Object.keys(by).sort((a, b) => MOMENTOS.findIndex((m) => m.id === a) - MOMENTOS.findIndex((m) => m.id === b));
    if (!keys.length) return `<p class="muted">Aún no hay cantos clasificados para este tiempo o celebración.${isEditor() ? ' <a href="#/editar/nuevo">Agregue uno</a> o <a href="#/importar">importe</a> su repertorio.' : ''}</p>`;
    return notes.map((n) => `<p class="warn">${esc(n)}</p>`).join('') + keys.map((k) => `<div style="margin:10px 0"><div class="muted small" style="text-transform:uppercase;letter-spacing:1px">${esc(MOMENTO[k].name)}</div>
      <div class="song-list">${by[k].slice(0, limit).map((s) => songItem(s)).join('')}</div></div>`).join('');
  }

  /* ================= Vistas ================= */
  const routes = {};
  function route(keepScroll) {
    S.cleanup.forEach((f) => { try { f(); } catch (e) { /* */ } }); S.cleanup = [];
    if (!S.user) { renderLogin(); return; }
    const hash = location.hash.slice(2) || 'inicio';
    const [path, qs] = hash.split('?');
    const parts = path.split('/').map(decodeURIComponent);
    const params = Object.fromEntries(new URLSearchParams(qs || ''));
    if (['editar', 'importar'].includes(parts[0]) && !isEditor()) { toast('Solo ' + EDITOR_NAMES + ' pueden agregar o editar cantos'); location.replace('#/inicio'); return; }
    const r = routes[parts[0]] || routes.inicio;
    $$('#nav a').forEach((a) => a.classList.toggle('active', a.dataset.r === (parts[0] === 'documento' ? 'documentos' : parts[0]) &&!(parts[0] === 'editar' && parts[1] !== 'nuevo')));
    $('#sidebar').classList.remove('open'); $('#scrim').classList.remove('show');
    view().innerHTML = '';
    view().style.animation = 'none'; void view().offsetWidth; view().style.animation = '';
    r(parts.slice(1), params);
    if (!params.keep && keepScroll !== true) window.scrollTo(0, 0);
  }

  /* ---------- Inicio ---------- */
  routes.inicio = () => {
    const tk = todayKey(); const day = getDay(tk);
    const sunK = C.nextSunday(new Date()); const sun = getDay(sunK);
    const recent = [...S.songs].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 5);
    const upcoming = S.setlists.filter((x) => x.date >= tk).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
    view().innerHTML = `
      <section class="hero" style="--day:${COLOR_VAR[day.color]}">
        <div class="kicker">${esc(fmtDate(tk))} · Ciclo ${day.cycle} · Año ${day.ferialYear}</div>
        <h1>${esc(day.celebration)}</h1>
        <div class="row"><span class="pill"><span class="dot" style="background:${COLOR_VAR[day.color]}"></span>${COLOR_NAME[day.color]}</span>
        <span class="pill">${esc(day.seasonName)}</span><span class="pill">${esc(day.rankLabel)}</span>
        ${day.commemorations.map((c) => `<span class="pill">Conmemoración: ${esc(c.name)}</span>`).join('')}
        ${day.optional.map((c) => `<span class="pill">Memoria libre: ${esc(c.name)}</span>`).join('')}</div>
        ${day.verificar ? `<p class="warn" style="margin-top:10px">${esc(day.note)}</p>` : ''}
        <div class="row" style="margin-top:14px"><a class="btn primary" href="#/lecturas/${tk}">Lecturas del día</a>
        <a class="btn" href="#/calendario/${tk}">Ver en el calendario</a></div>
      </section>
      <div class="section-title"><h2>Próximo domingo</h2><span class="muted">${esc(fmtDate(sunK, { day: 'numeric', month: 'long' }))}</span></div>
      <div class="card" style="border-left:5px solid ${COLOR_VAR[sun.color]}">
        <h3>${esc(sun.celebration)}</h3>
        <p class="muted" style="margin:0 0 10px">${esc(sun.seasonName)} · Ciclo ${sun.cycle} · Color ${COLOR_NAME[sun.color].toLowerCase()}</p>
        <div class="row"><button class="btn primary editor-only" id="prepSunday">Preparar repertorio del domingo</button>
        <a class="btn" href="#/lecturas/${sunK}">Lecturas</a></div>
        <div class="section-title"><h3 style="margin:0">Cantos recomendados</h3></div>
        ${recommendHTML(sun, 2)}
      </div>
      ${upcoming.length ? `<div class="section-title"><h2>Próximos repertorios</h2></div><div class="cards">${upcoming.map(setlistCard).join('')}</div>` : ''}
      <div class="section-title"><h2>Modificadas recientemente</h2><a class="muted small" href="#/biblioteca?sort=recientes">ver todas</a></div>
      <div class="song-list">${recent.map((s) => songItem(s)).join('')}</div>
      <p class="muted small" style="margin-top:30px">Biblioteca: ${S.songs.length} cantos · ${S.setlists.length} repertorios · ${S.favs.size} favoritos</p>`;
    $('#prepSunday').onclick = () => createSetlistForDay(sunK, true);
  };

  /** Completa un repertorio con un canto sugerido por cada momento vacío, sin repetir cantos. */
  function suggestInto(sl, day) {
    const { by } = recommend(day); let n = 0;
    const has = (m) => sl.items.some((i) => i.momento === m);
    MASS_ORDER.forEach((m) => {
      if (!by[m] || has(m)) return;
      if ((m === 'kyrie' && has('acto-penitencial')) || (m === 'aclamacion-evangelio' && has('aleluya')) || (m === 'aleluya' && has('aclamacion-evangelio'))) return;
      const pick = by[m].find((s) => !sl.items.some((i) => i.songId === s.id));
      if (pick) { sl.items.push({ songId: pick.id, momento: m, transpose: (pick.prefs && pick.prefs.transpose) || 0 }); n++; }
    });
    return n;
  }

  async function createSetlistForDay(dateKey, suggest) {
    if (!guardEditor()) return;
    const day = getDay(dateKey);
    const existing = S.setlists.find((x) => x.date === dateKey && x.celebration === day.celebration);
    if (existing) { location.hash = '#/repertorio/' + existing.id; return; }
    const sl = { id: DB.uid(), name: `${day.celebration}`, date: dateKey, celebration: day.celebration, season: day.season, type: 'misa', notes: '', items: [], createdAt: Date.now() };
    if (suggest) {
      suggestInto(sl, day);
    }
    await saveSetlist(sl);
    toast(suggest && sl.items.length ? 'Repertorio creado con cantos sugeridos' : 'Repertorio creado');
    location.hash = '#/repertorio/' + sl.id;
  }

  /* ---------- Biblioteca ---------- */
  routes.biblioteca = (_, params) => {
    const f = { tiempo: params.tiempo || '', momento: params.momento || '', key: params.key || '', instrument: params.instrument || '', tag: params.tag || '', person: params.person || '', fav: !!params.fav, source: params.source || '', sort: params.sort || 'relevancia' };
    let q = params.q || '';
    const keys = uniq(S.songs.map((s) => keyLabel(s.key)).filter(Boolean)).sort();
    const instruments = uniq(S.songs.flatMap((s) => s.instruments || [])).sort();
    const tags = uniq(S.songs.flatMap((s) => s.tags || [])).sort((a, b) => a.localeCompare(b, 'es'));
    const opt = (v, l, cur) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`;
    view().innerHTML = `
      <div class="row"><h1 style="margin:0">Biblioteca</h1><span class="spacer"></span>
        <a class="btn editor-only" href="#/importar">Importar</a><a class="btn primary editor-only" href="#/editar/nuevo">＋ Nueva canción</a></div>
      <div class="filters">
        <input type="search" id="q" placeholder="Título, fragmento de letra, autor…" value="${esc(q)}" style="flex:1;min-width:220px">
        <select id="fTiempo"><option value="">Todos los tiempos</option>${TIEMPOS.map((t) => opt(t.id, t.name, f.tiempo)).join('')}</select>
        <select id="fMomento"><option value="">Todos los momentos</option>${MOMENTOS.map((m) => opt(m.id, m.name, f.momento)).join('')}</select>
        <select id="fKey"><option value="">Tonalidad</option>${keys.map((k) => opt(k, k, f.key)).join('')}</select>
        <select id="fInst"><option value="">Instrumento</option>${instruments.map((k) => opt(k, k, f.instrument)).join('')}</select>
        <select id="fTag"><option value="">Etiqueta</option>${tags.map((k) => opt(k, k, f.tag)).join('')}</select>
        <input type="text" id="fPerson" placeholder="Autor / compositor" value="${esc(f.person)}" style="width:170px">
        <select id="fSource"><option value="">Toda fuente</option>${Object.entries(SOURCES).map(([k, v]) => opt(k, v, f.source)).join('')}</select>
        <select id="fSort">${opt('relevancia', 'Orden: título / relevancia', f.sort)}${opt('recientes', 'Orden: recientes', f.sort)}${opt('tono', 'Orden: tonalidad', f.sort)}</select>
        <button class="btn ${f.fav ? 'on' : ''}" id="fFav">★ Favoritos</button>
        <button class="btn" id="fClear">Limpiar</button>
      </div>
      <div class="muted small" id="count"></div>
      <div class="song-list" id="results" style="margin-top:8px"></div>`;
    const run = () => {
      const res = search(q, f);
      $('#count').textContent = `${res.length} canto${res.length === 1 ? '' : 's'}`;
      const max = 300;
      $('#results').innerHTML = res.length ? res.slice(0, max).map((s) => songItem(s, q)).join('') + (res.length > max ? `<p class="muted">Mostrando ${max} de ${res.length}. Refine la búsqueda.</p>` : '') : '<div class="empty-state">No se encontraron cantos con esos criterios.</div>';
      const p = new URLSearchParams(Object.entries({ q, ...f, fav: f.fav ? '1' : '' }).filter(([k, v]) => v && !(k === 'sort' && v === 'relevancia')));
      history.replaceState(null, '', '#/biblioteca' + (p.toString() ? '?' + p : ''));
    };
    $('#q').oninput = (e) => { q = e.target.value; run(); };
    [['#fTiempo', 'tiempo'], ['#fMomento', 'momento'], ['#fKey', 'key'], ['#fInst', 'instrument'], ['#fTag', 'tag'], ['#fSource', 'source'], ['#fSort', 'sort']].forEach(([id, k]) => { $(id).onchange = (e) => { f[k] = e.target.value; run(); }; });
    $('#fPerson').oninput = (e) => { f.person = e.target.value; run(); };
    $('#fFav').onclick = (e) => { f.fav = !f.fav; e.target.classList.toggle('on', f.fav); run(); };
    $('#fClear').onclick = () => { location.hash = '#/biblioteca'; };
    run();
    $('#q').focus();
  };

  routes.favoritos = () => {
    const favs = S.songs.filter((s) => isFav(s.id)).sort((a, b) => a.title.localeCompare(b.title, 'es'));
    view().innerHTML = `<h1>Favoritos</h1>${favs.length ? `<div class="song-list">${favs.map((s) => songItem(s)).join('')}</div>` : '<div class="empty-state">Aún no hay favoritos. Pulse ☆ en cualquier canción para guardarla aquí.</div>'}`;
  };

  /* ---------- Tiempos litúrgicos ---------- */
  routes.tiempos = (parts, params) => {
    if (parts[0]) return tiempoDetail(parts[0], params);
    view().innerHTML = `<h1>Tiempos y celebraciones</h1><p class="muted">Navegue desde el tiempo litúrgico hasta la celebración, el momento de la misa y la canción.</p>
      <div class="cards">${TIEMPOS.map((t) => {
        const n = S.songs.filter((s) => (s.tiempos || []).includes(t.id)).length;
        return `<a class="card season-card" style="--sc:${COLOR_VAR[t.color]}" href="#/tiempos/${t.id}"><h3>${esc(t.name)}</h3><div class="muted small">${esc(t.desc)}</div><div class="small" style="margin-top:8px"><b>${n}</b> canto${n === 1 ? '' : 's'}</div></a>`;
      }).join('')}</div>`;
  };
  function tiempoDetail(id, params) {
    const t = TIEMPO[id]; if (!t) return routes.tiempos([]);
    const songs = S.songs.filter((s) => (s.tiempos || []).includes(id));
    const celebs = uniq(songs.flatMap((s) => s.celebraciones || [])).sort((a, b) => a.localeCompare(b, 'es'));
    const cel = params.celebracion || '';
    const filtered = cel ? songs.filter((s) => (s.celebraciones || []).includes(cel)) : songs;
    const groups = MOMENTOS.map((m) => ({ m, items: filtered.filter((s) => (s.momentos || []).includes(m.id)).sort((a, b) => a.title.localeCompare(b.title, 'es')) })).filter((g) => g.items.length);
    const noMoment = filtered.filter((s) => !(s.momentos || []).length);
    view().innerHTML = `<a class="muted small" href="#/tiempos">← Tiempos litúrgicos</a>
      <h1 style="border-left:6px solid ${COLOR_VAR[t.color]};padding-left:12px">${esc(t.name)}</h1>
      <p class="muted">${esc(t.desc)} · ${songs.length} cantos</p>
      ${celebs.length ? `<div class="chips" style="margin:10px 0 18px"><a class="chip ${!cel ? 'on' : ''}" href="#/tiempos/${id}">Todas las celebraciones</a>${celebs.map((c) => `<a class="chip ${c === cel ? 'on' : ''}" href="#/tiempos/${id}?celebracion=${encodeURIComponent(c)}">${esc(c)}</a>`).join('')}</div>` : ''}
      ${groups.map((g) => `<div class="section-title"><h3 style="margin:0">${esc(g.m.name)}</h3><span class="muted small">${g.items.length}</span></div><div class="song-list">${g.items.map((s) => songItem(s)).join('')}</div>`).join('') || '<div class="empty-state">Todavía no hay cantos en este tiempo.</div>'}
      ${noMoment.length ? `<div class="section-title"><h3 style="margin:0">Sin momento asignado</h3></div><div class="song-list">${noMoment.map((s) => songItem(s)).join('')}</div>` : ''}`;
  }

  /* ---------- Vista de canción ---------- */
  /** Si una línea pegada tal cual no cabe en la pantalla, achica la letra de ese canto para que no se corte ni se desalineen los acordes. */
  function fitRaw(box) {
    if (!box) return;
    const go = () => {
      const raws = box.querySelectorAll('.ln.raw'); if (!raws.length) { box.style.removeProperty('--raw-scale'); return; }
      box.style.setProperty('--raw-scale', 1);
      const avail = box.clientWidth - 4; let widest = 0;
      raws.forEach((l) => { widest = Math.max(widest, l.scrollWidth); });
      if (widest > avail && avail > 0) box.style.setProperty('--raw-scale', Math.max(0.55, Math.floor((avail / widest) * 100) / 100));
    };
    requestAnimationFrame(go);
    if (!box._fitRaw) { box._fitRaw = true; if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (box.isConnected) go(); }); window.addEventListener('resize', () => { if (box.isConnected) go(); }); }
  }
  /** ¿El texto tiene acordes en su propia línea, encima de la letra (como se pegó)? */
  const isRawChords = (src) => String(src || '').split('\n').some((l) => l.trim() && !l.includes('[') && M.isChordLine(l));
  function renderLyrics(src, o) {
    if (isRawChords(src)) {
      // Se muestra tal cual se escribió: letra de ancho fijo, acordes en su línea
      const shift = o.semis - o.capo;
      let html = '', chorus = false;
      // líneas que mezclan acordes y letra (Word convertido desde PDF): los acordes van en su línea
      M.fixMixedLines(String(src).replace(/\r\n?/g, '\n')).replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').split('\n').forEach((l) => {
        const t = l.trim();
        if (/^\{\s*(soc|start_of_chorus)\b/i.test(t)) { chorus = true; const m = t.match(/:\s*([^}]*)\}/); if (m && m[1].trim()) html += `<div class="ln section">${esc(m[1].trim())}</div>`; return; }
        if (/^\{\s*(eoc|end_of_chorus)\b/i.test(t)) { chorus = false; return; }
        if (/^\{.*\}$/.test(t)) { html += renderLyrics(t, o); return; }
        if (!t) { html += '<div class="ln empty"></div>'; return; }
        const cls = 'ln raw' + (chorus ? ' chorus' : '');
        if (!l.includes('[') && M.isChordLine(l)) { if (o.mode !== 'lyrics') html += `<div class="${cls} ch-line">${esc(M.transposeChordLine(l.replace(/\s+$/, ''), shift, o.flats))}</div>`; return; }
        if (l.includes('[')) { html += renderLyrics(l, o); return; }
        html += o.mode === 'lyrics' ? `<div class="ln${chorus ? ' chorus' : ''}">${esc(t.replace(/\s{2,}/g, ' '))}</div>` : `<div class="${cls}">${esc(l.replace(/\s+$/, ''))}</div>`;
      });
      return html;
    }
    const parsed = M.parseChordPro(src);
    let html = '';
    const shift = o.semis - o.capo;
    parsed.lines.forEach((l) => {
      if (l.type === 'empty') { html += '<div class="ln empty"></div>'; return; }
      if (l.type === 'section') { html += `<div class="ln section">${esc(l.text)}</div>`; return; }
      if (l.type === 'comment') { html += `<div class="ln ${o.mode === 'lyrics' ? 'section' : 'comment'}">${esc(l.text)}</div>`; return; }
      const cls = 'ln' + (l.chorus ? ' chorus' : '');
      if (o.mode === 'lyrics') {
        const text = l.segments.map((s) => s.text).join('').replace(/\s{2,}/g, ' ').trim();
        if (text) html += `<div class="${cls}">${esc(text)}</div>`;
        return;
      }
      if (!l.segments.some((s) => s.chord)) { html += `<div class="${cls}">${esc(l.segments.map((s) => s.text).join(''))}</div>`; return; }
      let line = `<div class="${cls}">`;
      let word = '';
      const flush = () => { if (word) { line += `<span class="w">${word}</span>`; word = ''; } };
      l.segments.forEach((seg) => {
        const chord = seg.chord ? M.transposeChord(seg.chord, shift, o.flats, o.notation) : '';
        const pieces = seg.text.match(/\S+\s*|\s+/g) || [''];
        pieces.forEach((p, i) => {
          const c = i === 0 ? chord : '';
          word += `<span class="seg"><span class="ch" ${c ? `data-ch="${esc(c)}"` : ''}>${esc(c)}</span><span class="tx">${esc(p) || (c ? '&nbsp;' : '')}</span></span>`;
          if (/\s$/.test(p) || p === '') flush();
        });
      });
      flush();
      html += line + '</div>';
    });
    return html;
  }

  routes.cancion = (parts, params) => {
    const s = S.byId.get(parts[0]);
    if (!s) { view().innerHTML = '<div class="empty-state">Canción no encontrada. <a href="#/biblioteca">Volver a la biblioteca</a></div>'; return; }
    const rep = params.rep ? S.setlists.find((x) => x.id === params.rep) : null;
    const repIdx = rep ? Number(params.i || 0) : -1;
    const repItem = rep ? rep.items[repIdx] : null;
    const origKey = M.parseKey(s.key) || M.parseKey(M.chordsInSong(s.lyrics)[0] || '');
    const st = { mode: S.settings.mode, semis: repItem ? repItem.transpose || 0 : (s.prefs && s.prefs.transpose) || 0 };
    view().innerHTML = `
      ${rep ? `<div class="song-nav"><a class="btn small" href="#/repertorio/${rep.id}">← ${esc(rep.name)}</a><span class="muted small">${repIdx + 1} / ${rep.items.length}${repItem && repItem.momento ? ' · ' + esc(MOMENTO[repItem.momento] ? MOMENTO[repItem.momento].name : '') : ''}</span></div>` : ''}
      <div class="song-head">
        <div style="flex:1;min-width:240px"><h1>${esc(s.title)}</h1>
          <div class="muted">${[s.author && 'Letra: ' + s.author, s.composer && 'Música: ' + s.composer].filter(Boolean).map(esc).join(' · ')}</div></div>
        <div class="row">
          ${s.audio ? '<button class="btn primary" id="audBtn" title="Escuchar el audio del canto, sin anuncios">🎵 Escuchar audio</button>' : ''}
          <button class="icon-btn" id="favBtn" title="Favorito (solo en este dispositivo)">${isFav(s.id) ? '★' : '☆'}</button>
          <button class="btn editor-only" id="addSet">＋ Repertorio</button>
          <a class="btn editor-only" href="#/editar/${s.id}">Editar</a>
          <button class="btn" id="moreBtn">⋯</button>
        </div>
      </div>
      <div class="toolbar" id="tb">
        <div class="grp seg-ctrl" role="group" aria-label="Modo de visualización"><button data-mode="chords">Letra y acordes</button><button data-mode="lyrics">Solo letra</button></div>
        <div class="grp chords-only"><span class="small muted">Transportar</span>
          <button class="icon-btn small" id="tDown" title="Bajar un semitono">−</button>
          <div class="keybox" id="keyBox"></div>
          <button class="icon-btn small" id="tUp" title="Subir un semitono">+</button>
          <button class="btn small" id="tReset" title="Volver a la tonalidad original">Original</button></div>
        <div class="grp"><button class="btn small" id="fsBtn" title="Pantalla completa">⛶ Pantalla completa</button></div>
      </div>
      <div class="song-stage" id="stage"><div class="song-body" id="body"></div></div>
      ${rep ? `<div class="song-nav">${repIdx > 0 ? `<a class="btn" href="#/cancion/${rep.items[repIdx - 1].songId}?rep=${rep.id}&i=${repIdx - 1}">← Anterior</a>` : '<span></span>'}${repIdx < rep.items.length - 1 ? `<a class="btn primary" href="#/cancion/${rep.items[repIdx + 1].songId}?rep=${rep.id}&i=${repIdx + 1}">Siguiente: ${esc((S.byId.get(rep.items[repIdx + 1].songId) || {}).title || '')} →</a>` : ''}</div>` : ''}
      <div class="card" style="margin-top:24px"><h3>Ficha del canto</h3><div class="info-grid">
        <div><b>Tonalidad original</b>${esc(origKey ? M.keyLongName(origKey) + ' (' + M.keyName(origKey, 'american') + ')' : '—')}</div>
        <div><b>Ritmo</b>${esc(s.rhythm || '—')}</div>
        <div><b>Capo recomendado</b>${s.capo ? s.capo : 'Sin capo'}</div><div><b>Instrumentos</b>${esc((s.instruments || []).join(', ') || '—')}</div>
        <div><b>Tiempos</b>${(s.tiempos || []).map((t) => `<a href="#/tiempos/${t}">${esc(TIEMPO[t] ? TIEMPO[t].name : t)}</a>`).join(', ') || '—'}</div>
        <div><b>Momentos</b>${(s.momentos || []).map((m) => `<a href="#/biblioteca?momento=${m}">${esc(MOMENTO[m] ? MOMENTO[m].name : m)}</a>`).join(', ') || '—'}</div>
        <div><b>Celebraciones</b>${esc((s.celebraciones || []).join('; ') || '—')}</div>
        <div><b>Etiquetas</b>${(s.tags || []).map((t) => `<a href="#/biblioteca?tag=${encodeURIComponent(t)}">${esc(t)}</a>`).join(', ') || '—'}</div>
        <div><b>Fuente / licencia</b>${esc(SOURCES[s.source] || s.source || '—')}${s.sourceUrl ? ` · <a href="${esc(s.sourceUrl)}" target="_blank" rel="noopener">enlace ↗</a>` : ''}</div>
        <div><b>Creada</b>${fmtTs(s.createdAt)}</div><div><b>Modificada</b>${fmtTs(s.updatedAt)}</div>
      </div>${s.notes ? `<p class="small" style="margin-top:12px"><b>Observaciones:</b> ${esc(s.notes)}</p>` : ''}</div>`;

    const body = $('#body'), stage = $('#stage');
    const notation = S.settings.notation;
    function draw() {
      st.semis = ((st.semis % 12) + 18) % 12 - 6; // rango −6…+5
      const key = M.transposeKey(origKey, st.semis);
      const flats = key ? M.keyPrefersFlats(key.pc, key.minor) : false;
      body.className = 'song-body' + (st.mode === 'lyrics' ? ' lyrics-mode' : '');
      body.innerHTML = renderLyrics(s.lyrics, { mode: st.mode, semis: st.semis, capo: 0, flats, notation });
      fitRaw(body);
      $$('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === st.mode));
      $$('.chords-only').forEach((g) => { g.style.display = st.mode === 'chords' ? '' : 'none'; });
      $('#keyBox').innerHTML = key ? `${esc(M.keyName(key, notation))}<small>${st.semis ? (st.semis > 0 ? '+' : '') + st.semis + ' semitono' + (Math.abs(st.semis) === 1 ? '' : 's') : 'original'}</small>` : `${st.semis > 0 ? '+' : ''}${st.semis}<small>semitonos</small>`;
    }
    draw();
    $$('[data-mode]').forEach((b) => { b.onclick = () => { st.mode = b.dataset.mode; S.settings.mode = st.mode; saveSettings(); draw(); }; });
    $('#tUp').onclick = () => { st.semis++; draw(); };
    $('#tDown').onclick = () => { st.semis--; draw(); };
    $('#tReset').onclick = () => { st.semis = 0; draw(); };
    $('#fsBtn').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else if (stage.requestFullscreen) stage.requestFullscreen().catch(() => toast('Pantalla completa no disponible')); else toast('Pantalla completa no disponible en este navegador'); };
    $('#favBtn').onclick = async (e) => { const on = await toggleFav(s.id); e.target.textContent = on ? '★' : '☆'; toast(on ? 'Añadida a favoritos' : 'Quitada de favoritos'); };
    if ($('#audBtn')) $('#audBtn').onclick = () => openAudio(s);
    $('#addSet').onclick = () => addToSetlistModal(s, st.semis);
    $('#moreBtn').onclick = () => songMenu(s, st);
    S.cleanup.push(() => { if (document.fullscreenElement) document.exitFullscreen(); });
  };

  function songMenu(s, st) {
    modal(`<h2>${esc(s.title)}</h2><div style="display:flex;flex-direction:column;gap:8px">
      <button class="btn editor-only" data-a="dup">Duplicar canción</button>
      <button class="btn" data-a="cho">Exportar como ChordPro (.cho)${st.semis ? ' en el tono actual' : ''}</button>
      <button class="btn" data-a="pdfc">Imprimir / PDF con acordes</button>
      <button class="btn" data-a="pdfl">Imprimir / PDF solo letra</button>
      <button class="btn danger editor-only" data-a="del">Eliminar canción…</button>
      <button class="btn" data-close>Cancelar</button></div>`, (box, close) => {
      box.onclick = async (e) => {
        const a = e.target.dataset.a; if (!a) return;
        if (a === 'dup') { const c = newSong({ ...clean(s), id: DB.uid(), title: s.title + ' (copia)', createdAt: Date.now() }); await saveSong(c); close(); toast('Canción duplicada'); location.hash = '#/editar/' + c.id; }
        if (a === 'cho') { const flats = keyFlatsFor(s, st.semis); download(fileName(s.title) + '.cho', toChordPro(s, st.semis, flats), 'text/plain'); close(); }
        if (a === 'pdfc' || a === 'pdfl') { close(); location.hash = `#/imprimir/cancion/${s.id}?modo=${a === 'pdfc' ? 'acordes' : 'letra'}&t=${st.semis}`; }
        if (a === 'del') {
          if (confirm(`¿Eliminar definitivamente «${s.title}»? También se quitará de los repertorios. Esta acción no se puede deshacer (salvo desde un respaldo).`)) { await deleteSong(s.id); close(); toast('Canción eliminada'); location.hash = '#/biblioteca'; }
        }
      };
    });
  }
  const fileName = (t) => M.normalize(t).replace(/\s+/g, '-').slice(0, 60) || 'cancion';
  function keyFlatsFor(s, semis) { const k = M.parseKey(s.key) || M.parseKey(M.chordsInSong(s.lyrics)[0] || ''); const t = M.transposeKey(k, semis); return t ? M.keyPrefersFlats(t.pc, t.minor) : false; }
  function toChordPro(s, semis, flats) {
    const k = M.parseKey(s.key);
    const head = [`{title: ${s.title}}`, s.author && `{lyricist: ${s.author}}`, s.composer && `{composer: ${s.composer}}`, k && `{key: ${M.keyName(M.transposeKey(k, semis || 0), 'american')}}`, s.capo && `{capo: ${s.capo}}`, s.timeSignature && `{time: ${s.timeSignature}}`, s.bpm && `{tempo: ${s.bpm}}`].filter(Boolean);
    return head.join('\n') + '\n\n' + (semis ? M.transposeChordPro(s.lyrics, semis, flats) : s.lyrics) + '\n';
  }

  function addToSetlistModal(s, semis) {
    const sorted = [...S.setlists].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    modal(`<h2>Agregar a repertorio</h2><p class="muted small">«${esc(s.title)}»${semis ? ` · tono ${semis > 0 ? '+' : ''}${semis}` : ''}</p>
      <label class="field">Momento<select id="mMom">${(s.momentos || []).concat(MOMENTOS.map((m) => m.id)).filter((v, i, a) => a.indexOf(v) === i).map((m) => `<option value="${m}">${esc(MOMENTO[m] ? MOMENTO[m].name : m)}</option>`).join('')}</select></label>
      <div style="display:flex;flex-direction:column;gap:6px;margin:12px 0">${sorted.map((sl) => `<button class="btn" data-id="${sl.id}" style="justify-content:space-between"><span>${esc(sl.name)}</span><span class="muted small">${sl.date ? esc(fmtDate(sl.date, { day: 'numeric', month: 'short', year: 'numeric' })) : ''}</span></button>`).join('') || '<p class="muted">No hay repertorios aún.</p>'}</div>
      <div class="row"><input type="text" id="mNew" placeholder="Nuevo repertorio…" style="flex:1"><button class="btn primary" id="mCreate">Crear y agregar</button></div>
      <div class="row" style="margin-top:12px"><span class="spacer"></span><button class="btn" data-close>Cerrar</button></div>`, (box, close) => {
      const add = async (sl) => { sl.items.push({ songId: s.id, momento: $('#mMom', box).value, transpose: semis || 0 }); await saveSetlist(sl); close(); toast('Agregada a «' + sl.name + '»'); };
      box.querySelectorAll('[data-id]').forEach((b) => { b.onclick = () => add(S.setlists.find((x) => x.id === b.dataset.id)); });
      $('#mCreate', box).onclick = () => { const name = $('#mNew', box).value.trim(); if (!name) return toast('Escriba un nombre'); add({ id: DB.uid(), name, date: todayKey(), celebration: '', type: 'misa', notes: '', items: [], createdAt: Date.now() }); };
    });
  }

  /** Aviso al pegar un canto copiado de un PDF: la copia no trae el lugar de los acordes; el archivo sí. */
  function lostPlaceModal(pick) {
    modal(`<h2>Los acordes llegaron sin su lugar</h2>
      <p>Esto pasa al copiar de un <b>PDF</b> (Google Drive, Chrome…): la copia trae todos los acordes juntos a la izquierda y ya no dice sobre qué sílaba va cada uno.</p>
      <p><b>Para que salga ordenado:</b> descargue el PDF y cárguelo aquí. Del archivo sí se puede leer el lugar de cada acorde.</p>
      <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-close>Dejarlo así</button><button class="btn primary" id="lpPick">📄 Elegir el PDF</button></div>`, (box, close) => {
      $('#lpPick', box).onclick = () => { close(); pick(); };
    });
  }

  /* ---------- Editor ---------- */
  routes.editar = (parts) => {
    const isNew = parts[0] === 'nuevo';
    const s = isNew ? newSong({}) : S.byId.get(parts[0]);
    if (!s) { view().innerHTML = '<div class="empty-state">Canción no encontrada.</div>'; return; }
    const checks = (items, sel, name) => items.map((i) => `<label><input type="checkbox" name="${name}" value="${i.id}" ${(sel || []).includes(i.id) ? 'checked' : ''}> ${esc(i.name)}</label>`).join('');
    const knownCelebs = uniq(S.songs.flatMap((x) => x.celebraciones || []).concat(C.SANCTORAL.map((c) => c.name))).sort((a, b) => a.localeCompare(b, 'es'));
    view().innerHTML = `
      <div class="row"><h1 style="margin:0">${isNew ? 'Nueva canción' : 'Editar canción'}</h1><span class="spacer"></span>
        ${isNew ? '' : `<a class="btn" href="#/cancion/${s.id}">Cancelar</a>`}<button class="btn primary" id="save">Guardar</button></div>
      <p class="muted small">Pegue o escriba el canto <b>tal cual</b>: cada línea de acordes encima de su letra, con espacios para ubicarlos sobre la sílaba. Se guarda y se muestra exactamente así, y se puede transportar y ver en «Solo letra». (También acepta acordes entre corchetes: <code>[G]Hoy venimos [D]ante Ti</code>.)</p>
      <div class="editor">
        <div>
          <fieldset><legend>Datos principales</legend><div class="grid2">
            <label class="field" style="grid-column:1/-1">Título *<input type="text" id="eTitle" value="${esc(s.title)}" required></label>
            <label class="field">Autor (letra)<input type="text" id="eAuthor" value="${esc(s.author)}"></label>
            <label class="field">Compositor (música)<input type="text" id="eComposer" value="${esc(s.composer)}"></label>
            <label class="field">Tonalidad original<input type="text" id="eKey" value="${esc(s.key)}" placeholder="G, Em, Sol, Mim…"></label>
            <label class="field">Ritmo<input type="text" id="eRhythm" value="${esc(s.rhythm)}" placeholder="Balada, vals, marcha…"></label>
            <label class="field">Capo recomendado<input type="number" id="eCapo" value="${esc(s.capo)}" min="0" max="11"></label>
            <label class="field">Instrumentos sugeridos<input type="text" id="eInst" value="${esc((s.instruments || []).join(', '))}" placeholder="guitarra, piano, órgano"></label>
            <div class="field audio-field" style="grid-column:1/-1">Audio del canto
              <div class="row"><label class="btn small primary">🎵 Subir audio (MP3)<input type="file" id="eAudio" accept="audio/*,.mp3,.m4a,.aac,.ogg,.oga,.opus,.wav,.weba" hidden></label>
                <span class="small muted" id="eAudioInfo"></span><span class="spacer"></span><button class="btn small danger" id="eAudioDel" type="button" hidden>Quitar audio</button></div>
              <audio id="eAudioPrev" controls preload="none" hidden></audio>
              <span class="small muted">Se escucha dentro del canto, sin anuncios, y le llega al coro. Suba solo audios propios o con permiso (por ejemplo, la grabación del ensayo).</span></div>
          </div></fieldset>
          <fieldset><legend>Letra y acordes (ChordPro)</legend>
            <div class="row" style="margin-bottom:8px"><label class="btn small primary" title="Word, PDF, LibreOffice, RTF, página web o texto">📄 Cargar desde archivo<input type="file" id="eFile" accept=".docx,.pdf,.odt,.rtf,.html,.htm,.txt,.md,.cho,.chordpro,.crd,.pro,text/plain,text/html,application/pdf,application/rtf,application/vnd.oasis.opendocument.text,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden></label><button class="btn small" id="conv" title="Opcional: pone cada acorde entre corchetes dentro de la letra">Acordes dentro de la letra [G]</button>
            <button class="btn small" id="trDown">Transponer texto −1</button><button class="btn small" id="trUp">Transponer texto +1</button>
            <button class="btn small" id="insChorus">Insertar coro</button></div>
            <textarea class="lyrics" id="eLyrics" spellcheck="false" wrap="off">${esc(isRawChords(s.lyrics) ? M.fixMixedLines(s.lyrics) : s.lyrics)}</textarea></fieldset>
          <fieldset><legend>Tiempo litúrgico</legend><div class="checks">${checks(TIEMPOS, s.tiempos, 'tiempo')}</div></fieldset>
          <fieldset><legend>Momento de la celebración</legend><div class="checks">${checks(MOMENTOS, s.momentos, 'momento')}</div></fieldset>
          <fieldset><legend>Clasificación adicional</legend><div class="grid2">
            <label class="field" style="grid-column:1/-1">Celebraciones (separadas por «;»)<input type="text" id="eCeleb" list="celebList" value="${esc((s.celebraciones || []).join('; '))}" placeholder="Domingo de Pentecostés; Santísimo Cuerpo y Sangre de Cristo"></label>
            <datalist id="celebList">${knownCelebs.map((c) => `<option value="${esc(c)}">`).join('')}</datalist>
            <label class="field" style="grid-column:1/-1">Etiquetas (separadas por comas)<input type="text" id="eTags" value="${esc((s.tags || []).join(', '))}"></label>
            <label class="field">Fuente / licencia<select id="eSource">${Object.entries(SOURCES).map(([k, v]) => `<option value="${k}" ${s.source === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
            <label class="field">Enlace a la fuente autorizada<input type="url" id="eUrl" value="${esc(s.sourceUrl)}" placeholder="https://"></label>
            <label class="field" style="grid-column:1/-1">Observaciones<textarea id="eNotes" rows="3">${esc(s.notes)}</textarea></label>
          </div></fieldset>
        </div>
        <div><div class="card preview" style="position:sticky;top:80px"><div class="row"><h3 style="margin:0">Vista previa</h3><span class="spacer"></span><span class="muted small" id="pvKey"></span></div><div class="song-body" id="pv"></div></div></div>
      </div>`;
    const ta = $('#eLyrics');
    const pv = () => {
      const k = M.parseKey($('#eKey').value) || M.parseKey(M.chordsInSong(ta.value)[0] || '');
      $('#pv').innerHTML = renderLyrics(ta.value, { mode: 'chords', semis: 0, capo: 0, flats: k ? M.keyPrefersFlats(k.pc, k.minor) : false, notation: S.settings.notation });
      fitRaw($('#pv'));
      $('#pvKey').textContent = k ? M.keyLongName(k) : '';
    };
    ta.oninput = pv; $('#eKey').oninput = pv; pv();
    $('#eFile').onchange = async (e) => {
      const file = e.target.files[0]; e.target.value = ''; if (!file) return;
      if (ta.value.trim() && !confirm('Se reemplazará la letra que ya está escrita. ¿Continuar?')) return;
      try {
        toast('Leyendo ' + file.name + '…');
        const [song] = await pickSongs(await songsFromFile(await file.arrayBuffer(), file.name), true);
        if (!song) return;
        ta.value = song.lyrics;
        if (!$('#eTitle').value.trim()) $('#eTitle').value = song.title;
        if (!$('#eKey').value.trim() && song.key) $('#eKey').value = song.key;
        if (song.notes && !$('#eNotes').value.trim()) $('#eNotes').value = song.notes;
        if (song.author && !$('#eAuthor').value.trim()) $('#eAuthor').value = song.author;
        if (song.capo && !Number($('#eCapo').value)) $('#eCapo').value = song.capo;
        (song.momentos || []).forEach((m) => { const cb = $(`input[name=momento][value="${m}"]`); if (cb) cb.checked = true; });
        (song.tiempos || []).forEach((t) => { const cb = $(`input[name=tiempo][value="${t}"]`); if (cb) cb.checked = true; });
        pv(); toast(M.chordsInSong(song.lyrics).length ? 'Listo: revise la letra y los acordes, luego pulse Guardar' : 'Se cargó la letra, pero no se encontraron acordes');
      } catch (err) { toast(err.message); }
    };
    TalCual.attach(ta, pv, () => lostPlaceModal(() => $('#eFile').click()));
    // Audio del canto
    const aud = { pending: null, url: null };
    const showAud = () => {
      const has = aud.pending ? aud.pending !== 'remove' : !!s.audio;
      const info = aud.pending && aud.pending !== 'remove' ? aud.pending : has ? s.audio : null;
      $('#eAudioInfo').textContent = info ? '♪ ' + info.name + ' · ' + fmtSize(info.size || (info.buf && info.buf.byteLength) || 0) + (aud.pending && aud.pending !== 'remove' ? ' (se guarda al pulsar Guardar)' : '') : aud.pending === 'remove' ? 'Se quitará al guardar' : 'Sin audio';
      $('#eAudioDel').hidden = !has;
      const pr = $('#eAudioPrev');
      if (aud.pending && aud.pending.buf) { if (aud.url) URL.revokeObjectURL(aud.url); aud.url = URL.createObjectURL(new Blob([aud.pending.buf], { type: aud.pending.type })); pr.src = aud.url; pr.hidden = false; }
      else if (!has) { pr.removeAttribute('src'); pr.hidden = true; }
      else if (!pr.src) getAudioUrl(s).then((u) => { pr.src = u; pr.hidden = false; }).catch(() => {});
    };
    S.cleanup.push(() => { if (aud.url) URL.revokeObjectURL(aud.url); });
    $('#eAudio').onchange = async (e) => {
      const file = e.target.files[0]; e.target.value = ''; if (!file) return;
      if (!/^audio\//.test(file.type) && !/\.(mp3|m4a|aac|ogg|oga|opus|wav|weba)$/i.test(file.name)) return toast('Ese archivo no es un audio. Use un MP3 o M4A.');
      if (file.size > 15 * 1024 * 1024) return toast('El audio pesa ' + fmtSize(file.size) + '. El máximo es 15 MB: use un MP3 más liviano (128 kbps).');
      aud.pending = { buf: await file.arrayBuffer(), name: file.name, type: file.type || 'audio/mpeg' };
      showAud(); toast('Audio listo: pulse Guardar');
    };
    $('#eAudioDel').onclick = () => { aud.pending = s.audio ? 'remove' : null; showAud(); };
    showAud();
    $('#conv').onclick = () => { ta.value = M.chordsOverLyricsToChordPro(ta.value); pv(); toast('Convertido a ChordPro'); };
    const tr = (n) => { const k = M.parseKey($('#eKey').value); const nk = M.transposeKey(k, n); const flats = nk ? M.keyPrefersFlats(nk.pc, nk.minor) : n < 0; ta.value = M.transposeChordPro(ta.value, n, flats); if (nk) $('#eKey').value = M.keyName(nk, 'american'); pv(); };
    $('#trUp').onclick = () => tr(1); $('#trDown').onclick = () => tr(-1);
    $('#insChorus').onclick = () => { const p = ta.selectionStart; ta.setRangeText('{soc: Coro}\n\n{eoc}\n', p, ta.selectionEnd, 'end'); pv(); ta.focus(); };
    if (!s.lyrics) {
      // Si se pega texto con acordes sobre la letra, ofrecer conversión automática
      // (se pega tal cual: los acordes quedan en su línea, encima de la letra)
    }
    $('#save').onclick = async () => {
      const title = $('#eTitle').value.trim();
      if (!title) { toast('El título es obligatorio'); $('#eTitle').focus(); return; }
      const key = $('#eKey').value.trim();
      if (key && !M.parseKey(key)) { toast('Tonalidad no válida (ej.: G, Em, Sol, Mim)'); $('#eKey').focus(); return; }
      Object.assign(s, {
        title, author: $('#eAuthor').value.trim(), composer: $('#eComposer').value.trim(), key,
        rhythm: $('#eRhythm').value.trim(),
        capo: Number($('#eCapo').value) || 0, instruments: list($('#eInst').value), lyrics: ta.value.replace(/\u00a0/g, ' ').replace(/\s+$/, ''),
        tiempos: $$('input[name=tiempo]:checked').map((i) => i.value), momentos: $$('input[name=momento]:checked').map((i) => i.value),
        celebraciones: $('#eCeleb').value.split(';').map((x) => x.trim()).filter(Boolean), tags: list($('#eTags').value),
        source: $('#eSource').value, sourceUrl: $('#eUrl').value.trim(), notes: $('#eNotes').value.trim(),
      });
      let extra;
      if (aud.pending === 'remove' && s.audio) {
        extra = { oldPath: isRepoPath(s.audio.path) ? s.audio.path : null };
        await DB.del('kv', 'audiofile:' + s.id); s.audio = null;
      } else if (aud.pending && aud.pending.buf) {
        const now = Date.now(); const p = aud.pending;
        const ext = (p.name.match(/\.([a-z0-9]{2,5})$/i) || [, 'mp3'])[1].toLowerCase();
        const path = Cloud.enabled() && Cloud.supportsFiles() ? `data/audio/${s.id}-${now}.${ext}` : 'local-' + now;
        extra = { upload: true, oldPath: s.audio && isRepoPath(s.audio.path) ? s.audio.path : null };
        await DB.setKV('audiofile:' + s.id, { path, buf: p.buf, type: p.type });
        s.audio = { path, name: p.name, size: p.buf.byteLength, type: p.type, updatedAt: now };
      }
      await saveSong(s, true, extra);
      toast(extra && extra.upload && Cloud.enabled() ? 'Canción guardada · el audio se está subiendo' : 'Canción guardada');
      location.hash = '#/cancion/' + s.id;
    };
  };

  /* ---------- Importar ---------- */
  function parseImportedText(text, filename) {
    const chunks = String(text).replace(/\r\n?/g, '\n').split(/\n(?:-{3,}|\{(?:new_song|ns)\})\n/i);
    return chunks.map((chunk) => {
      let body = chunk.trim();
      if (!body) return null;
      const { meta } = M.parseChordPro(body);
      body = body.split('\n').filter((l) => !/^\s*\{\s*(title|t|subtitle|st|artist|composer|lyricist|key|capo|tempo|time)\s*:/i.test(l)).join('\n').trim();
      let title = meta.title;
      if (!title) {
        const lines = body.split('\n'); const first = lines[0] || '';
        if (first && !M.isChordLine(first) && !/\[/.test(first) && first.length < 80) { title = first.trim(); body = lines.slice(1).join('\n').trim(); }
      }
      if (!title) title = (filename || 'Canción importada').replace(/\.[^.]+$/, '');
      body = body.replace(/\u00a0/g, ' ');
      return newSong({ title, lyrics: body, author: meta.lyricist || meta.artist || '', composer: meta.composer || '', key: meta.key && M.parseKey(meta.key) ? meta.key : '', capo: Number(meta.capo) || 0, bpm: Number(meta.tempo) || 80, timeSignature: meta.time || '4/4', source: 'usuario' });
    }).filter(Boolean);
  }
  /** Lee un Word (.docx) o PDF y devuelve su texto, listo para convertir en canto. */
  async function fileText(buf, name) {
    if (window.PdfText && PdfText.isPdf(buf)) return PdfText.toText(buf);
    if (Docx.isZip(buf)) return Docx.toText(buf);
    if (/\.doc$/i.test(name || '')) throw new Error('Es un .doc antiguo: ábralo en Word y use «Guardar como» → Documento de Word (.docx).');
    throw new Error('El archivo no es un Word (.docx) ni un PDF.');
  }
  /* ----- Word / PDF → canto(s) ----- */
  const normTxt = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\([^)]*\)/g, ' ').replace(/[^A-Za-z0-9]+/g, ' ').trim().toUpperCase();
  const MOMENTO_ALIAS = { piedad: 'kyrie', 'senor ten piedad': 'kyrie', 'preparacion de las ofrendas': 'ofertorio', ofrendas: 'ofertorio', 'accion de gracias': 'accion-gracias', 'despedida': 'salida', 'final': 'salida', 'canto final': 'salida', 'paz': 'cordero' };
  MOMENTO_ALIAS['aclamacion antes del evangelio'] = 'aclamacion-evangelio'; MOMENTO_ALIAS['canto penitencial'] = 'acto-penitencial';
  function momentoOf(label) {
    const n = normTxt(label).toLowerCase().replace(/^\d+ /, '').replace(/^canto (de |para |del )?(la |el )?/, ''); if (!n) return null;
    for (const { id, name } of MOMENTOS) { const m = normTxt(name).toLowerCase(); if (n === m || n.startsWith(m + ' ')) return id; }
    for (const a in MOMENTO_ALIAS) if (n === a || n.startsWith(a + ' ')) return MOMENTO_ALIAS[a];
    return null;
  }
  /** Títulos en MAYÚSCULAS → normales («ENTRADA – ESTAMOS EN LA ESPERA» → «Entrada – Estamos en la espera»). */
  const unshout = (t) => /[a-záéíóúñ]/.test(t) ? t : t.toLowerCase().replace(/(^|[–—-]\s*|[.!?¿¡]\s*)([a-záéíóúñ])/g, (m, a, b) => a + b.toUpperCase());
  const NOTE_RE = /^(nota|notas|introducci[oó]n|intro|acompañamiento|ritmo|tonalidad|tono sugerido|tono|indicaci[oó]n|se conserva|solo letra)\b|\|\s*tonalidad|tonalidad sugerida/i;
  const LABEL_RE = /^(estrofa|coro|estribillo|puente|final|antífona|antifona|respuesta|verso|interludio)\b/i;
  /** ¿Este párrafo empieza un canto? Un título de Word, o una línea en negrita con número («1. CANTO DE ENTRADA»). */
  const isSongMark = (text, bold, heading) => { const t = String(text || '').trim(); if (!t) return false; if (heading) return true; return !!bold && /^\d{1,2}\s*[.)]\s+\S/.test(t) && t.length < 90 && !M.isChordLine(t); };
  /** ¿Es el nombre del canto (línea en negrita justo debajo de «1. CANTO DE ENTRADA»)? */
  const isSongName = (text, bold) => { const t = String(text || '').trim(); return !!bold && !!t && t.length < 80 && !M.isChordLine(t) && !LABEL_RE.test(t) && !NOTE_RE.test(t) && !/^\d{1,2}\s*[.)]\s/.test(t); };

  /** Arma un canto con las líneas de una sección del documento. */
  function sectionToSong(title, lines, extra) {
    lines = M.fixMixedLines(lines.join('\n')).split('\n');
    const notes = []; const body = []; const introLines = []; let key = '';
    const firstChord = lines.findIndex((l) => l.trim() && M.isChordLine(l));
    lines.forEach((l, i) => {
      const t = l.trim();
      const km = t.match(/(?:tonalidad|tono)[^:]*:[^(\n]*\(([^)]+)\)/i) || t.match(/(?:tonalidad|tono)[^:]*:\s*([A-G][#b]?m?|(?:Do|Re|Mi|Fa|Sol|La|Si)[#b]?m?)\b/i);
      if (km && !key && M.parseKey(km[1].trim())) key = km[1].trim();
      const intro = t.match(/^introducci[oó]n\s*:\s*([^•|\n]+)/i);
      if (intro) {
        const ch = intro[1].split(/[\s–—-]+/).filter(Boolean);
        if (ch.length && ch.every((x) => M.isChord(x))) introLines.push('{c: Introducción}', ch.map((x) => '[' + x + ']').join(' '), '');
      }
      if (t && (NOTE_RE.test(t) || (firstChord > 0 && i < firstChord && !M.isChordLine(l) && /[.:;|•]/.test(t) && t.length > 50))) { notes.push(t.replace(/\s*•\s*/g, '\n')); return; }
      if (t && t.length < 45 && LABEL_RE.test(t) && !M.isChordLine(l)) { if (body.length && body[body.length - 1].trim()) body.push(''); body.push(`{c: ${unshout(t).replace(/[{}]/g, '')}}`); return; }
      body.push(l.replace(/\s+$/, ''));
    });
    while (body.length && !body[0].trim()) body.shift();
    while (body.length && !body[body.length - 1].trim()) body.pop();
    // sangría que comparten todas las líneas (viene de la hoja): se quita sin mover los acordes
    const ind = Math.min(...body.filter((l) => l.trim() && !/^\s*\{/.test(l)).map((l) => l.match(/^ */)[0].length));
    if (ind > 0 && ind < 40) for (let i = 0; i < body.length; i++) if (!/^\s*\{/.test(body[i])) body[i] = body[i].slice(Math.min(ind, body[i].match(/^ */)[0].length));
    let lyrics = body.join('\n');
    if (introLines.length) lyrics = introLines.join('\n') + '\n' + lyrics;
    const s = newSong({ title, lyrics, key: key ? key : '', notes: notes.join('\n'), source: 'usuario', ...extra });
    if (!s.key) { const first = M.chordsInSong(s.lyrics)[0]; const k = first && M.parseKey(first); if (k) s.key = M.keyName(k, 'american'); }
    return s;
  }

  const domBold = (el) => { const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n, any = false; while ((n = tw.nextNode())) { if (!n.data.trim()) continue; any = true; if (!n.parentElement.closest('b,strong')) return false; } return any; };
  /** Word dibujado tal como se ve → párrafos con los acordes alineados sobre la sílaba. */
  async function docxBlocksAsSeen(buf) {
    const { html, page } = await Docx.toHtml(buf, { layout: true });
    const box = document.createElement('div'); box.className = 'docx-paper layout'; box.setAttribute('aria-hidden', 'true');
    box.dataset.deftab = page.defTab;
    box.style.cssText = `position:fixed;left:-30000px;top:0;width:${(page.textPt * 4 / 3).toFixed(1)}px;padding:0;border:0;visibility:hidden`;
    box.innerHTML = html; document.body.appendChild(box);
    try {
      TalCual.layoutTabs(box);
      // cada renglón que Word dibuja es una línea (así los acordes que Word baja de renglón quedan en su lugar)
      return TalCual.linesAsSeen(box).map(({ t, el, b }) => ({ t: el.classList.contains('li') ? t.replace(/^(\s*)•\s?/, '$1') : t, h: /^H[1-6]$/.test(el.tagName) ? Number(el.tagName[1]) : 0, b, li: el.classList.contains('li') }));
    } finally { box.remove(); }
  }
  /** Cualquier archivo → párrafos {t, h, b, li}. */
  async function fileBlocks(buf, name) {
    const u8 = new Uint8Array(buf.slice(0, 8));
    const head = String.fromCharCode(...u8);
    const lines = (t) => String(t).split('\n').map((x) => ({ t: x, h: 0, b: false, li: false }));
    if (window.PdfText && PdfText.isPdf(buf)) return lines(await PdfText.toText(buf));
    if (Docx.isZip(buf)) {
      const zip = Docx.readZip(buf);
      if (zip['word/document.xml']) { try { return await docxBlocksAsSeen(buf); } catch (e) { return (await Docx.toBlocks(buf)); } }
      if (zip['content.xml']) return (await TalCual.odtBlocks(zip)).map((b) => ({ ...b, b: false }));
      throw new Error('Este archivo comprimido no es un documento que se pueda leer (use Word .docx, PDF, .odt, .rtf o texto).');
    }
    if (u8[0] === 0xd0 && u8[1] === 0xcf && u8[2] === 0x11 && u8[3] === 0xe0) throw new Error('Es un Word antiguo (.doc): ábralo en Word y use «Guardar como» → Documento de Word (.docx).');
    if (/^\x89PNG|^\xff\xd8|^GIF8|^RIFF/.test(head)) throw new Error('Es una imagen: no se puede sacar el texto de una foto. Use el Word, el PDF o copie y pegue el texto.');
    const text = TalCual.decodeText(buf);
    if (/^\s*\{\\rtf/.test(text)) return lines(TalCual.rtfText(text));
    if (/\.html?$/i.test(name || '') || /^\s*<(!doctype html|html|body|div|p|pre|table)\b/i.test(text)) {
      const t = await TalCual.htmlText(text);
      if (t != null) return lines(t);
    }
    return lines(TalCual.cleanPlain(text));
  }

  /** Lee un Word o PDF y devuelve los cantos encontrados: [{song, pick, chords}]. Un Word con títulos se separa en un canto por título. */
  async function songsFromFile(buf, name, extra, edits) {
    edits = edits || {};
    extra = extra || {};
    let blocks;
    blocks = await fileBlocks(buf, name);
    blocks = blocks.flatMap((b) => String(b.t).replace(/\u00a0/g, ' ').replace(/[\u2028\u2029\v\f\r]/g, '\n').split('\n').map((t) => ({ ...b, t })));
    // un \u00abt\u00edtulo\u00bb de Word justo debajo de una l\u00ednea de acordes es letra (pasa en Word convertidos desde PDF)
    blocks = blocks.map((b, i) => (b.h && i > 0 && blocks[i - 1].t.trim() && M.isChordLine(blocks[i - 1].t) ? { ...b, h: 0 } : b));
    if (!blocks.some((b) => b.t.trim())) throw new Error(/\.pdf$/i.test(name || '') ? 'El PDF no tiene texto que se pueda leer (quizá es una foto escaneada).' : 'El documento está vacío.');
    const out = [];
    const isMark = (b) => isSongMark(b.t, b.b, b.h);
    const heads = blocks.filter(isMark);
    const hasChords = (ls) => ls.some((l) => l.trim() && M.isChordLine(l));
    if (heads.length >= 2) {
      // Un canto por cada título del documento
      const index = blocks.filter((b) => b.li && b.t.trim()).map((b) => b.t.trim());
      let cur = null; const secs = [];
      blocks.forEach((b) => {
        if (isMark(b)) { cur = { head: b.t.trim(), name: null, lines: [] }; secs.push(cur); }
        else if (cur && !b.li) { if (!cur.name && !cur.lines.some((l) => l.trim()) && !b.h && isSongName(b.t, b.b)) cur.name = b.t.trim(); else cur.lines.push(b.t); }
      });
      for (const sec of secs) {
        if (!sec.lines.some((l) => l.trim())) continue;
        const ref = normTxt(sec.name || sec.head);
        if (edits[ref] != null) sec.lines = String(edits[ref]).split('\n');
        if (sec.name) {
          // «1. CANTO DE ENTRADA» + «La Virgen de Guadalupe»
          const mom = momentoOf(sec.head.replace(/^\s*\d+\s*[.)]\s*/, ''));
          const ch = hasChords(sec.lines);
          out.push({ ref, chords: ch, pick: ch || !!mom, song: sectionToSong(unshout(sec.name), sec.lines, { ...extra, momentos: mom ? [mom] : [] }) });
          continue;
        }
        let title = sec.head.replace(/^\s*\d+\s*[.)\-–]\s*/, '');
        const am = title.match(/\(([^)]+)\)\s*$/);
        const author = am && !/acordes|tradicional|bis|\d/i.test(am[1]) ? am[1].trim().toLowerCase().replace(/(^|\s)(\p{L})/gu, (x, a, b) => a + b.toUpperCase()) : '';
        const nh = normTxt(title);
        const ix = index.find((i) => { const ni = normTxt(i); return ni.length > 3 && nh.startsWith(ni); });
        title = unshout(ix ? ix.replace(/\s*\([^)]*\)\s*$/, '').trim() : title);
        const parts = title.split(/\s+[–—-]\s+/);
        const mom = parts.length > 1 ? momentoOf(parts[0]) : momentoOf(title);
        if (mom && parts.length > 1 && !/^tradicional$/i.test(parts.slice(1).join(' ').trim())) title = parts.slice(1).join(' – ');
        else if (mom && parts.length > 1) title = parts[0] + ' (tradicional)';
        const ch = hasChords(sec.lines);
        const song = sectionToSong(title, sec.lines, { ...extra, momentos: mom ? [mom] : [], ...(author ? { author } : {}) });
        out.push({ ref, song, chords: ch, pick: ch || !!mom });
      }
    }
    if (!out.length) {
      // Un solo canto: la primera línea es el título (si no es de acordes)
      const lines = edits['*'] != null ? String(edits['*']).split('\n') : blocks.map((b) => b.t);
      while (lines.length && !lines[0].trim()) lines.shift();
      let title = (name || 'Canción importada').replace(/\.[^.]+$/, '').replace(/_/g, ' ');
      const info = { momentos: [], tiempos: [], author: '' };
      // Encabezado: «VEN SEÑOR (Entrada/Comunión) ADVIENTO», «Autor: …» → título, momentos, tiempo y autor
      const eat = (t) => String(t)
        .replace(/(^|\s)capo(?:traste)?\s*:?\s*(\d{1,2})\b/i, (m, a, n) => { if (Number(n) <= 11) { info.capo = Number(n); return ' '; } return m; })
        .replace(/\b(?:autor(?:es)?|letra y m[uú]sica|letra)\s*:\s*(.+)$/i, (m, a) => { if (!info.author) info.author = a.trim(); return ''; })
        .replace(/\(([^)]*)\)/g, (m, inner) => { const ms = inner.split(/\s*[/,;]\s*|\s+y\s+/).map((x) => momentoOf(x)).filter(Boolean); if (ms.length) { info.momentos.push(...ms); return ' '; } return m; })
        .replace(/(^|\s)(adviento|navidad|cuaresma|semana santa|pascua|tiempo ordinario)\s*$/i, (m, a, w) => { const id = TIEMPOS.find((x) => normTxt(x.name) === normTxt(w) || normTxt(x.id) === normTxt(w)); if (id) { info.tiempos.push(id.id); return ''; } return m; })
        .replace(/\s{2,}/g, ' ').trim();
      if (lines[0] && !M.isChordLine(lines[0]) && lines[0].trim().length < 120) { const t = eat(lines.shift().trim()); if (t) title = unshout(t); }
      for (let k = 0; k < 3 && lines.length; k++) {
        const t = lines[0].trim();
        if (!t) { if (info.author) break; lines.shift(); continue; }
        if (M.isChordLine(lines[0]) || t.length > 90) break;
        const rest = eat(t);
        if (rest === t) break;
        lines.shift(); if (rest && title === rest) continue;
      }
      const ex = { ...extra };
      if (info.author && !ex.author) ex.author = info.author;
      if (info.capo && !ex.capo) ex.capo = info.capo;
      if (info.momentos.length && !(ex.momentos || []).length) ex.momentos = [...new Set(info.momentos)];
      if (info.tiempos.length && !(ex.tiempos || []).length) ex.tiempos = [...new Set(info.tiempos)];
      out.push({ ref: '*', song: sectionToSong(title, lines, ex), chords: hasChords(lines), pick: true });
    }
    return out;
  }
  /** Si hay varios cantos, deja elegir cuáles crear. Devuelve las canciones elegidas. */
  function pickSongs(cands, single) {
    if (cands.length === 1) return Promise.resolve([cands[0].song]);
    return new Promise((resolve) => {
      const close = modal(`<h2>${single ? 'Elija el canto' : 'Cantos encontrados en el documento'}</h2>
        <p class="small muted">${single ? 'El documento tiene varios cantos. Elija cuál cargar.' : 'Marque los cantos que quiere crear. Las partes que no son cantos (indicaciones, índice, observaciones) vienen desmarcadas.'}</p>
        <div class="checks" style="display:grid;grid-template-columns:1fr;gap:6px;max-height:55vh;overflow:auto">${cands.map((c, i) => `<label><input type="${single ? 'radio' : 'checkbox'}" name="pk" value="${i}" ${(single ? i === cands.findIndex((x) => x.pick) : c.pick) ? 'checked' : ''}> <b>${esc(c.song.title)}</b> <span class="small muted">${[c.song.momentos && c.song.momentos[0] ? MOMENTO[c.song.momentos[0]].name : '', c.chords ? 'con acordes' + (c.song.key ? ' · ' + c.song.key : '') : 'sin acordes'].filter(Boolean).map(esc).join(' · ')}</span></label>`).join('')}</div>
        <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-close>Cancelar</button><button class="btn primary" id="pkOk">${single ? 'Cargar' : 'Crear cantos'}</button></div>`, (box, cl) => {
        $('#pkOk', box).onclick = () => { const sel = $$('input[name=pk]:checked', box).map((i) => cands[Number(i.value)].song); cl(); resolve(sel); };
      });
      const m = $('#modal'); const prev = m.onclick; m.onclick = (e) => { if (e.target === m || e.target.closest('[data-close]')) resolve([]); prev(e); };
      void close;
    });
  }
  const isSongFile = (name) => /\.(docx|pdf|odt|rtf|html?|doc)$/i.test(name || '');

  async function importBackup(data, replace) {
    if (replace) { await DB.clear('songs'); await DB.clear('setlists'); }
    const songs = (data.songs || []).map((x) => newSong(x));
    await DB.bulkPut('songs', songs);
    await DB.bulkPut('setlists', data.setlists || []);
    if (data.settings) { S.settings = Object.assign({ ...DEFAULT_SETTINGS }, data.settings); await saveSettings(); }
    if (data.celebrations) { S.celebrations = data.celebrations; await DB.setKV('celebrations', S.celebrations); }
    for (const d of data.docs || []) { const { b64, ...meta } = d; meta.path = null; if (b64) await saveDoc(meta, Cloud.unb64(b64)); }
    await DB.setKV('seeded', true);
    await load();
    if (isEditor()) Sync.publishAll();
    return songs.length;
  }
  routes.importar = () => {
    view().innerHTML = `<h1>Importar canciones</h1>
      <div class="grid2">
        <div class="card"><h3>Desde archivos</h3><p class="muted small">Formatos: <b>Word (.docx)</b>, <b>PDF</b>, <b>LibreOffice (.odt)</b>, <b>RTF</b> y <b>páginas web (.html)</b> con los acordes sobre la letra (se respetan tal cual), <b>.txt</b> (acordes sobre la letra o ChordPro), <b>.cho / .chordpro / .crd / .pro</b> (ChordPro), <b>.json</b> (respaldo del Cantoral o lista de canciones). Puede seleccionar varios archivos. En un .txt puede separar varias canciones con una línea <code>---</code>.</p>
          <input type="file" id="files" multiple accept=".docx,.pdf,.odt,.rtf,.html,.htm,.txt,.md,.cho,.chordpro,.crd,.pro,text/plain,text/html,application/pdf,application/rtf,application/vnd.oasis.opendocument.text,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.json,application/json"></div>
        <div class="card"><h3>Pegar texto</h3><p class="muted small">La primera línea se usará como título si no hay directiva <code>{title: …}</code>.</p>
          <textarea id="paste" rows="10" wrap="off" class="nowrap" placeholder="Título del canto&#10;G         D&#10;Hoy venimos ante Ti&#10;..." style="font-family:Consolas,monospace"></textarea>
          <div class="row" style="margin-top:8px"><button class="btn primary" id="pasteBtn">Importar texto</button></div></div>
      </div>
      <div id="impRes" style="margin-top:18px"></div>
      <div class="card" style="margin-top:18px"><h3>Derechos de autor</h3><p class="small">Importe solo cantos de <b>dominio público</b>, con <b>permiso</b> del titular, o textos litúrgicos oficiales. Muchos cantos católicos contemporáneos están protegidos: para uso parroquial, consulte licencias como las de su editorial o sociedad de gestión. Indique la fuente y el enlace autorizado en la ficha de cada canción.</p>
      <p class="small">Fuentes de dominio público útiles: <a href="https://www.cpdl.org" target="_blank" rel="noopener">CPDL (Choral Public Domain Library)</a>, <a href="https://gregobase.selapa.net" target="_blank" rel="noopener">GregoBase (canto gregoriano)</a>, <a href="https://hymnary.org" target="_blank" rel="noopener">Hymnary.org</a> (verifique el estado de derechos de cada texto).</p></div>`;
    const showRes = (songs) => {
      $('#impRes').innerHTML = `<div class="card"><h3>${songs.length} canción(es) importada(s)</h3><p class="muted small">Revise cada una para asignar tiempo litúrgico y momento de la misa.</p><div class="song-list">${songs.map((s) => songItem(s)).join('')}</div></div>`;
    };
    $('#files').onchange = async (e) => {
      const imported = [];
      for (const file of e.target.files) {
        if (isSongFile(file.name)) {
          try { for (const song of await pickSongs(await songsFromFile(await file.arrayBuffer(), file.name))) imported.push(await saveSong(song)); } catch (err) { toast(file.name + ': ' + err.message); }
          continue;
        }
        const text = await file.text();
        if (/\.json$/i.test(file.name)) {
          let data; try { data = JSON.parse(text); } catch (err) { toast('JSON no válido: ' + file.name); continue; }
          if (data && data.app === 'cantoral-liturgico') {
            const replace = confirm('Es un respaldo completo del Cantoral.\n\nAceptar = REEMPLAZAR toda la biblioteca actual por el respaldo.\nCancelar = COMBINAR (agrega y actualiza sin borrar).');
            const n = await importBackup(data, replace); toast(`Respaldo restaurado: ${n} cantos`); routes.importar(); return;
          }
          const arr = Array.isArray(data) ? data : data.songs || [];
          for (const x of arr) { if (x && x.title) imported.push(await saveSong(newSong({ ...x, id: x.id && !S.byId.has(x.id) ? x.id : DB.uid() }))); }
        } else {
          for (const song of parseImportedText(text, file.name)) imported.push(await saveSong(song));
        }
      }
      showRes(imported); e.target.value = '';
    };
    TalCual.attach($('#paste'), null, () => lostPlaceModal(() => $('#files').click()));
    $('#pasteBtn').onclick = async () => {
      const t = $('#paste').value; if (!t.trim()) return toast('Pegue el texto de una canción');
      const imported = []; for (const song of parseImportedText(t, 'Canción importada')) imported.push(await saveSong(song));
      $('#paste').value = ''; showRes(imported);
    };
  };

  /* ---------- Repertorios ---------- */
  function setlistCard(sl) {
    const day = sl.date ? getDay(sl.date) : null;
    return `<a class="card season-card" style="--sc:${day ? COLOR_VAR[day.color] : 'var(--line)'}" href="#/repertorio/${sl.id}"><h3>${esc(sl.name)}</h3>
      <div class="muted small">${sl.date ? esc(fmtDate(sl.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })) : 'Sin fecha'} · ${sl.items.length} canto${sl.items.length === 1 ? '' : 's'}</div>
      ${sl.celebration ? `<div class="small" style="margin-top:6px">${esc(sl.celebration)}</div>` : ''}</a>`;
  }
  routes.repertorios = (_, params) => {
    const tk = todayKey();
    const tab = params.ver || 'proximos';
    const test = {
      todos: () => true, proximos: (x) => (x.date || '9999') >= tk, pasados: (x) => (x.date || '9999') < tk,
      temporada: (x) => x.type === 'temporada', coro: (x) => x.type === 'coro',
    }[tab] || (() => true);
    const filtered = S.setlists.filter(test)
      .sort((a, b) => tab === 'pasados' ? (b.date || '').localeCompare(a.date || '') : (a.date || '').localeCompare(b.date || ''));
    view().innerHTML = `<div class="row"><h1 style="margin:0">Repertorios</h1><span class="spacer"></span>
      <button class="btn editor-only" id="newSunday">Repertorio del domingo</button><button class="btn primary editor-only" id="newSet">＋ Nuevo repertorio</button></div>
      <div class="chips" style="margin:14px 0">${[['proximos', 'Próximos'], ['pasados', 'Pasados'], ['temporada', 'Por tiempo litúrgico'], ['coro', 'Repertorios de coro'], ['todos', 'Todos']].map(([k, l]) => `<a class="chip ${tab === k ? 'on' : ''}" href="#/repertorios?ver=${k}">${l}</a>`).join('')}</div>
      ${filtered.length ? `<div class="cards">${filtered.map(setlistCard).join('')}</div>` : '<div class="empty-state">No hay repertorios en esta vista.</div>'}`;
    $('#newSunday').onclick = () => createSetlistForDay(C.nextSunday(new Date()), true);
    $('#newSet').onclick = () => newSetlistModal();
  };
  function newSetlistModal() {
    modal(`<h2>Nuevo repertorio</h2><div class="grid2">
      <label class="field" style="grid-column:1/-1">Nombre<input type="text" id="nName" placeholder="Misa dominical, Ensayo coro…"></label>
      <label class="field">Tipo<select id="nType"><option value="misa">Lista para una misa</option><option value="coro">Repertorio de coro</option><option value="temporada">Repertorio de un tiempo litúrgico</option></select></label>
      <label class="field">Fecha de la celebración<input type="date" id="nDate" value="${todayKey()}"></label>
      <label class="field" style="grid-column:1/-1">Tiempo litúrgico (para repertorios de temporada)<select id="nSeason"><option value="">—</option>${TIEMPOS.map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select></label>
      <label class="field" style="grid-column:1/-1"><span><input type="checkbox" id="nSuggest" checked> Rellenar con cantos sugeridos según el calendario / tiempo</span></label>
      </div><div class="row" style="margin-top:14px"><span class="spacer"></span><button class="btn" data-close>Cancelar</button><button class="btn primary" id="nOk">Crear</button></div>`, (box, close) => {
      $('#nDate', box).onchange = (e) => { if (!$('#nName', box).value && e.target.value) $('#nName', box).value = getDay(e.target.value).celebration; };
      $('#nOk', box).onclick = async () => {
        const date = $('#nDate', box).value; const type = $('#nType', box).value; const season = $('#nSeason', box).value;
        const day = date ? getDay(date) : null;
        const sl = { id: DB.uid(), name: $('#nName', box).value.trim() || (season ? 'Repertorio de ' + TIEMPO[season].name : day ? day.celebration : 'Repertorio'), date, celebration: type === 'misa' && day ? day.celebration : '', season: season || (day ? day.season : ''), type, notes: '', items: [], createdAt: Date.now() };
        if ($('#nSuggest', box).checked) {
          if (type === 'temporada' && season) {
            MOMENTOS.forEach((m) => S.songs.filter((s) => (s.tiempos || []).includes(season) && (s.momentos || []).includes(m.id)).forEach((s) => { if (!sl.items.some((i) => i.songId === s.id)) sl.items.push({ songId: s.id, momento: m.id, transpose: 0 }); }));
          } else if (day) suggestInto(sl, day);
        }
        await saveSetlist(sl); close(); location.hash = '#/repertorio/' + sl.id;
      };
      $('#nName', box).focus();
    });
  }
  routes.repertorio = (parts) => {
    const sl = S.setlists.find((x) => x.id === parts[0]);
    if (!sl) { view().innerHTML = '<div class="empty-state">Repertorio no encontrado. <a href="#/repertorios">Volver</a></div>'; return; }
    const day = sl.date ? getDay(sl.date) : null;
    if (!isEditor()) return setlistReadOnly(sl, day);
    view().innerHTML = `<a class="muted small" href="#/repertorios">← Repertorios</a>
      <div class="row" style="margin-top:6px"><input type="text" id="slName" value="${esc(sl.name)}" style="font-family:var(--font-title);font-size:1.5rem;flex:1;min-width:240px;background:transparent;border-color:transparent"></div>
      <div class="row" style="margin:6px 0 14px">
        <label class="field">Fecha<input type="date" id="slDate" value="${esc(sl.date || '')}"></label>
        <label class="field">Tipo<select id="slType">${[['misa', 'Misa'], ['coro', 'Coro'], ['temporada', 'Tiempo litúrgico']].map(([v, l]) => `<option value="${v}" ${sl.type === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <span class="spacer"></span>
        ${sl.items.length ? `<a class="btn primary" href="#/cancion/${sl.items[0].songId}?rep=${sl.id}&i=0">▶ Iniciar</a>` : ''}
        <button class="btn" id="slPrint">Exportar PDF</button><button class="btn" id="slSuggest">Sugerir cantos</button><button class="btn danger" id="slDel">Eliminar</button>
      </div>
      ${day ? `<div class="card" style="border-left:5px solid ${COLOR_VAR[day.color]};margin-bottom:14px;padding:12px 16px"><b>${esc(day.celebration)}</b> <span class="muted small">· ${esc(day.seasonName)} · ${esc(day.rankLabel)} · Ciclo ${day.cycle} · Color ${COLOR_NAME[day.color].toLowerCase()}</span>
        · <a class="small" href="#/lecturas/${sl.date}">Lecturas</a></div>` : ''}
      <div id="items"></div>
      <div class="card" style="margin-top:14px"><h3>Agregar canto</h3><input type="search" id="addQ" placeholder="Buscar canción para agregar…" style="width:100%"><div class="add-results song-list" id="addRes"></div></div>
      <label class="field" style="margin-top:14px">Notas del repertorio<textarea id="slNotes" rows="3" placeholder="Indicaciones para el coro, solistas, ensayo…">${esc(sl.notes || '')}</textarea></label>`;
    const itemsEl = $('#items');
    let dragFrom = -1;
    const drawItems = () => {
      itemsEl.innerHTML = sl.items.length ? sl.items.map((it, i) => {
        const s = S.byId.get(it.songId);
        const k = s ? M.parseKey(s.key) : null;
        const tk = k ? M.keyName(M.transposeKey(k, it.transpose || 0), S.settings.notation) : '';
        return `<div class="set-item" draggable="true" data-i="${i}">
          <span class="handle" title="Arrastrar para reordenar">⠿</span><span class="num">${i + 1}</span>
          <div class="body"><a href="#/cancion/${it.songId}?rep=${sl.id}&i=${i}"><b>${esc(s ? s.title : '(canción eliminada)')}</b></a><div class="muted small">${esc(s ? s.author : '')}</div></div>
          <select data-mom="${i}"><option value="">Momento…</option>${MOMENTOS.map((m) => `<option value="${m.id}" ${it.momento === m.id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select>
          <button class="icon-btn small" data-t="${i}" data-d="-1" title="Bajar semitono">−</button><span class="keybox" style="min-width:44px">${esc(tk) || (it.transpose || 0)}</span><button class="icon-btn small" data-t="${i}" data-d="1" title="Subir semitono">+</button>
          <button class="icon-btn small" data-up="${i}" title="Subir">↑</button><button class="icon-btn small" data-down="${i}" title="Bajar">↓</button>
          <button class="icon-btn small" data-rm="${i}" title="Quitar">✕</button></div>`;
      }).join('') : '<div class="empty-state">Este repertorio está vacío. Agregue cantos abajo o use «Sugerir cantos».</div>';
      $$('.set-item', itemsEl).forEach((row) => {
        row.ondragstart = (e) => { dragFrom = Number(row.dataset.i); row.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', row.dataset.i); };
        row.ondragend = () => row.classList.remove('dragging');
        row.ondragover = (e) => { e.preventDefault(); row.classList.add('over'); };
        row.ondragleave = () => row.classList.remove('over');
        row.ondrop = (e) => { e.preventDefault(); row.classList.remove('over'); const to = Number(row.dataset.i); if (dragFrom < 0 || dragFrom === to) return; const [m] = sl.items.splice(dragFrom, 1); sl.items.splice(to, 0, m); dragFrom = -1; persist(); };
      });
    };
    const persist = async () => { await saveSetlist(sl); drawItems(); };
    itemsEl.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.t) { const it = sl.items[Number(b.dataset.t)]; it.transpose = (((it.transpose || 0) + Number(b.dataset.d)) % 12 + 18) % 12 - 6; persist(); }
      if (b.dataset.up) { const i = Number(b.dataset.up); if (i > 0) { [sl.items[i - 1], sl.items[i]] = [sl.items[i], sl.items[i - 1]]; persist(); } }
      if (b.dataset.down) { const i = Number(b.dataset.down); if (i < sl.items.length - 1) { [sl.items[i + 1], sl.items[i]] = [sl.items[i], sl.items[i + 1]]; persist(); } }
      if (b.dataset.rm) { sl.items.splice(Number(b.dataset.rm), 1); persist(); }
    };
    itemsEl.onchange = (e) => { if (e.target.dataset.mom) { sl.items[Number(e.target.dataset.mom)].momento = e.target.value; persist(); } };
    drawItems();
    $('#slName').onchange = (e) => { sl.name = e.target.value.trim() || sl.name; persist(); };
    $('#slDate').onchange = (e) => { sl.date = e.target.value; if (sl.type === 'misa' && sl.date) sl.celebration = getDay(sl.date).celebration; saveSetlist(sl).then(() => route()); };
    $('#slType').onchange = (e) => { sl.type = e.target.value; persist(); };
    $('#slNotes').onchange = (e) => { sl.notes = e.target.value; persist(); };
    $('#addQ').oninput = (e) => {
      const q = e.target.value; const res = q.trim() ? search(q).slice(0, 30) : [];
      $('#addRes').innerHTML = res.map((s) => `<button class="song-item" data-add="${s.id}" style="text-align:left;cursor:pointer"><div class="body"><div class="t">${esc(s.title)}</div><div class="meta">${esc((s.momentos || []).map((m) => MOMENTO[m] ? MOMENTO[m].name : m).join(', '))}</div></div><span class="key">＋</span></button>`).join('');
    };
    $('#addRes').onclick = (e) => {
      const b = e.target.closest('[data-add]'); if (!b) return;
      const s = S.byId.get(b.dataset.add);
      sl.items.push({ songId: s.id, momento: (s.momentos || [])[0] || '', transpose: (s.prefs && s.prefs.transpose) || 0 }); persist(); toast('Agregada: ' + s.title);
    };
    $('#slSuggest').onclick = () => {
      if (sl.type === 'temporada' && sl.season) { MOMENTOS.forEach((m) => S.songs.filter((s) => (s.tiempos || []).includes(sl.season) && (s.momentos || []).includes(m.id)).forEach((s) => { if (!sl.items.some((i) => i.songId === s.id)) sl.items.push({ songId: s.id, momento: m.id, transpose: 0 }); })); persist(); return; }
      if (!day) return toast('Asigne una fecha para sugerir cantos según el calendario');
      const n = suggestInto(sl, day);
      sl.items.sort((a, b) => (MASS_ORDER.indexOf(a.momento) + 1 || 99) - (MASS_ORDER.indexOf(b.momento) + 1 || 99));
      persist(); toast(n ? `${n} canto(s) sugerido(s) agregados` : 'No hay más sugerencias para los momentos vacíos');
    };
    $('#slPrint').onclick = () => modal(`<h2>Exportar repertorio a PDF</h2><p class="muted small">Se abrirá una vista de impresión. En el diálogo del navegador elija «Guardar como PDF».</p>
      <div style="display:flex;flex-direction:column;gap:8px"><a class="btn" href="#/imprimir/repertorio/${sl.id}?modo=acordes" data-close>Letras con acordes (para músicos)</a>
      <a class="btn" href="#/imprimir/repertorio/${sl.id}?modo=letra" data-close>Solo letras (para coro y asamblea)</a>
      <a class="btn" href="#/imprimir/repertorio/${sl.id}?modo=indice" data-close>Solo índice (orden de la celebración)</a><button class="btn" data-close>Cancelar</button></div>`);
    $('#slDel').onclick = async () => { if (guardEditor() && confirm(`¿Eliminar el repertorio «${sl.name}»? Las canciones no se borran.`)) { await deleteSetlist(sl.id); toast('Repertorio eliminado'); location.hash = '#/repertorios'; } };
  };

  /** Vista del repertorio para el usuario de solo lectura (coro). */
  function setlistReadOnly(sl, day) {
    view().innerHTML = `<a class="muted small" href="#/repertorios">← Repertorios</a>
      <h1 style="margin-top:8px">${esc(sl.name)}</h1>
      <div class="row" style="margin:6px 0 14px"><span class="muted">${sl.date ? esc(fmtDate(sl.date)) : 'Sin fecha'}</span><span class="spacer"></span>
        ${sl.items.length ? `<a class="btn primary" href="#/cancion/${sl.items[0].songId}?rep=${sl.id}&i=0">▶ Iniciar</a>` : ''}<button class="btn" id="slPrint">Exportar PDF</button></div>
      ${day ? `<div class="card" style="border-left:5px solid ${COLOR_VAR[day.color]};margin-bottom:14px;padding:12px 16px"><b>${esc(day.celebration)}</b> <span class="muted small">· ${esc(day.seasonName)} · Ciclo ${day.cycle} · Color ${COLOR_NAME[day.color].toLowerCase()}</span>
        · <a class="small" href="#/lecturas/${sl.date}">Lecturas</a></div>` : ''}
      ${sl.items.map((it, i) => {
        const s = S.byId.get(it.songId); const k = s ? M.parseKey(s.key) : null;
        return `<a class="set-item" style="text-decoration:none" href="#/cancion/${it.songId}?rep=${sl.id}&i=${i}"><span class="num">${i + 1}</span>
          <div class="body"><b>${esc(s ? s.title : '(canción no disponible)')}</b><div class="muted small">${esc(it.momento && MOMENTO[it.momento] ? MOMENTO[it.momento].name : '')}</div></div>
          <span class="keybox">${esc(k ? M.keyName(M.transposeKey(k, it.transpose || 0), S.settings.notation) : '')}</span></a>`;
      }).join('') || '<div class="empty-state">Este repertorio aún no tiene cantos.</div>'}
      ${sl.notes ? `<div class="card" style="margin-top:14px"><h3>Notas</h3><p style="white-space:pre-wrap;margin:0">${esc(sl.notes)}</p></div>` : ''}`;
    $('#slPrint').onclick = () => modal(`<h2>Exportar repertorio a PDF</h2><p class="muted small">En el diálogo del navegador elija «Guardar como PDF».</p>
      <div style="display:flex;flex-direction:column;gap:8px"><a class="btn" href="#/imprimir/repertorio/${sl.id}?modo=acordes" data-close>Letras con acordes</a>
      <a class="btn" href="#/imprimir/repertorio/${sl.id}?modo=letra" data-close>Solo letras</a>
      <a class="btn" href="#/imprimir/repertorio/${sl.id}?modo=indice" data-close>Solo índice</a><button class="btn" data-close>Cancelar</button></div>`);
  }

  /* ---------- Documentos ---------- */
  const fmtSize = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round((n || 0) / 1024)) + ' KB');
  routes.documentos = () => {
    const cur = getDay(todayKey()).season;
    const docs = [...S.docs].sort((a, b) => a.title.localeCompare(b.title, 'es'));
    const groups = TIEMPOS.map((t) => ({ t, items: docs.filter((d) => (d.tiempos || []).includes(t.id)) })).filter((g) => g.items.length);
    const general = docs.filter((d) => !(d.tiempos || []).length);
    if (general.length) groups.push({ t: { id: 'general', name: 'Todo el año', color: 'blanco' }, items: general });
    const item = (d) => `<a class="song-item doc-item" href="#/documento/${d.id}"><span class="doc-ico">W</span><div class="body"><div class="t">${esc(d.title)}</div><div class="meta">${esc(d.fileName || '')}${d.size ? ' · ' + fmtSize(d.size) : ''} · ${esc(fmtTs(d.updatedAt))}</div></div></a>`;
    view().innerHTML = `<div class="row"><h1 style="margin:0">Documentos</h1><span class="spacer"></span><button class="btn primary editor-only" id="docNew">＋ Subir documento de Word</button></div>
      <p class="muted">Documentos de Word ordenados por tiempo litúrgico.</p>
      ${docs.length ? `<input type="search" id="docQ" placeholder="Buscar documento…" style="width:100%;margin-bottom:10px">
      <div class="chips" style="margin-bottom:6px">${groups.map((g) => `<button class="chip" data-jump="${g.t.id}"><span class="dot" style="background:${COLOR_VAR[g.t.color]}"></span> ${esc(g.t.name)} (${g.items.length})</button>`).join('')}</div>` : ''}
      ${groups.map((g) => `<section class="doc-group" id="doc-${g.t.id}"><h2><span class="dot" style="background:${COLOR_VAR[g.t.color]}"></span>${esc(g.t.name)}${g.t.id === cur ? ' <span class="badge">Tiempo actual</span>' : ''}</h2><div class="song-list">${g.items.map(item).join('')}</div></section>`).join('')
        || `<div class="empty-state">${isEditor() ? 'Aún no hay documentos. Pulse «Subir documento de Word».' : 'Aún no hay documentos publicados.'}</div>`}`;
    if ($('#docNew')) $('#docNew').onclick = () => docModal(null);
    $$('[data-jump]').forEach((b) => { b.onclick = () => { const s = $('#doc-' + b.dataset.jump); if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' }); }; });
    if ($('#docQ')) $('#docQ').oninput = (e) => {
      const t = M.normalize(e.target.value);
      $$('.doc-item').forEach((a) => { a.hidden = !!t && !M.normalize(a.textContent).includes(t); });
      $$('.doc-group').forEach((g) => { g.hidden = !$$('.doc-item', g).some((a) => !a.hidden); });
    };
  };

  function docModal(orig) {
    if (!guardEditor()) return;
    const isNew = !orig;
    const d = orig ? { ...orig, tiempos: [...(orig.tiempos || [])] } : { id: DB.uid(), title: '', tiempos: [], notes: '', fileName: '' };
    modal(`<h2>${isNew ? 'Subir documento de Word' : 'Editar documento'}</h2>
      <label class="field">${isNew ? 'Archivo de Word (.docx) *' : 'Reemplazar el archivo (opcional)'}<input type="file" id="dFile" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"></label>
      ${isNew ? '' : `<p class="small muted" style="margin:4px 0 0">Archivo actual: ${esc(d.fileName)}</p>`}
      <p class="small" id="dMsg" style="min-height:1.2em"></p>
      <label class="field">Título *<input type="text" id="dTitle" value="${esc(d.title)}"></label>
      <fieldset style="margin-top:10px"><legend>Tiempo litúrgico (puede marcar varios; sin marcar = todo el año)</legend><div class="checks">${TIEMPOS.map((t) => `<label><input type="checkbox" name="dT" value="${t.id}" ${d.tiempos.includes(t.id) ? 'checked' : ''}> ${esc(t.name)}</label>`).join('')}</div></fieldset>
      <label class="field" style="margin-top:10px">Notas (opcional)<textarea id="dNotes" rows="2">${esc(d.notes || '')}</textarea></label>
      <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-close>Cancelar</button><button class="btn primary" id="dSave">Guardar</button></div>`, (box, close) => {
      let buf = null;
      const msg = (t, ok) => { const m = $('#dMsg', box); m.textContent = t; m.style.color = ok ? 'var(--c-verde)' : 'var(--c-rojo)'; };
      $('#dFile', box).onchange = async (e) => {
        buf = null; msg('');
        const file = e.target.files[0]; if (!file) return;
        if (/\.doc$/i.test(file.name)) return msg('Es un archivo .doc antiguo. Ábralo en Word y use Archivo → Guardar como → «Documento de Word (.docx)».');
        if (!/\.docx$/i.test(file.name)) return msg('Elija un documento de Word terminado en .docx');
        if (file.size > 15 * 1048576) return msg('El archivo es muy grande (máximo 15 MB).');
        const b = await file.arrayBuffer();
        try { await Docx.toHtml(b); } catch (err) { return msg(err.message); }
        buf = b; d.fileName = file.name;
        if (!$('#dTitle', box).value.trim()) $('#dTitle', box).value = file.name.replace(/\.docx$/i, '');
        msg('✓ Documento leído correctamente (' + fmtSize(b.byteLength) + ')', true);
      };
      $('#dSave', box).onclick = async () => {
        const title = $('#dTitle', box).value.trim();
        if (isNew && !buf) return msg('Elija el archivo de Word.');
        if (!title) return msg('Escriba un título.');
        d.title = title; d.tiempos = $$('input[name=dT]:checked', box).map((i) => i.value); d.notes = $('#dNotes', box).value.trim();
        if (buf && !isNew && d.edits) delete d.edits; // archivo nuevo: los cantos se leen otra vez del Word
        await saveDoc(d, buf); close();
        toast(isNew ? 'Documento subido' : 'Documento guardado');
        if (location.hash === '#/documento/' + d.id) route(); else location.hash = '#/documento/' + d.id;
      };
    });
  }

  /* ----- Documentos con acordes: «Letra y acordes» / «Solo letra» y transportar ----- */
  /** Separa en párrafos propios las líneas cortadas con salto de línea (Mayús+Enter en Word), conservando el formato. */
  function splitDocLines(root) {
    $$('p, h1, h2, h3, h4, h5, h6', root).forEach((p) => {
      for (let guard = 0; guard < 500; guard++) {
        const tw = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
        let n, hit = null;
        while ((n = tw.nextNode())) { const i = n.data.indexOf('\n'); if (i >= 0) { hit = [n, i]; break; } }
        if (!hit) break;
        const r = document.createRange(); r.setStart(p, 0); r.setEnd(hit[0], hit[1]);
        const line = p.cloneNode(false); line.appendChild(r.extractContents());
        if (!line.textContent) line.classList.add('empty');
        p.parentNode.insertBefore(line, p);
        hit[0].data = hit[0].data.slice(1);
      }
      if (!p.textContent) p.classList.add('empty');
    });
  }
  /** Transporta los acordes de una línea manteniendo, en lo posible, su posición sobre la letra. */
  function transposeAligned(s, semis, flats) {
    const lead = s.match(/^\s*/)[0]; let out = lead, debt = 0;
    s.slice(lead.length).replace(/(\S+)(\s*)/g, (_, tok, sp) => {
      const core = tok.replace(/^\(|\)$/g, '');
      let nt = tok;
      if (M.isChord(core)) nt = tok.replace(core, M.transposeChord(core, semis, flats, /^(Do|Re|Mi|Fa|Sol|La|Si)/.test(core) ? 'latin' : 'american'));
      if (!sp || /\t/.test(sp)) { out += nt + sp; debt = 0; return ''; }
      let adj = debt + nt.length - tok.length, n = sp.length;
      if (adj > 0) { const cut = Math.min(adj, n - 1); n -= cut; adj -= cut; } else if (adj < 0) { n -= adj; adj = 0; }
      debt = adj; out += nt + ' '.repeat(n);
      return '';
    });
    return out;
  }
  /** Si el documento tiene líneas de acordes, muestra los modos y el transportador. */
  const docBarHtml = (chords) => (chords ? `<div class="grp seg-ctrl" role="group" aria-label="Modo de visualización"><button data-dm="chords">Letra y acordes</button><button data-dm="lyrics">Solo letra</button></div>
        <div class="grp" data-tr><span class="small muted">Transportar</span>
          <button class="icon-btn small" data-a="down" title="Bajar un semitono">−</button><div class="keybox" data-a="key"></div><button class="icon-btn small" data-a="up" title="Subir un semitono">+</button>
          <button class="btn small" data-a="orig" title="Volver a la tonalidad original">Original</button></div>` : '')
        + '<div class="grp editor-only"><button class="btn small" data-a="edit" title="Abrir este canto en el editor">✎ Editar canto</button></div>';
  /** Mide sin el zoom de la hoja (las medidas quedan en la escala real del documento). */
  const unzoomed = (p, fn) => { const z = p.style.zoom; p.style.zoom = ''; try { return fn(); } finally { p.style.zoom = z; } };
  /** Tras cambiar acordes, las tabulaciones se recalculan para que sigan en su sitio. */
  function docRelayout() { const p = $('#dPaper'); if (p && p.classList.contains('layout')) unzoomed(p, () => TalCual.layoutTabs(p)); }
  /**
   * Fija los renglones de acordes y la letra que va debajo (no se vuelven a cortar) y anota cuánto ancho
   * necesitan: en pantallas angostas la hoja se angosta hasta ahí y el resto del texto se acomoda solo.
   */
  function markKeep(p) {
    const els = $$(':scope > p, :scope > h1, :scope > h2, :scope > h3, :scope > h4, :scope > h5, :scope > h6', p);
    const left = p.getBoundingClientRect().left + 36; let max = 0;
    const ext = (x) => { const r = document.createRange(); r.selectNodeContents(x); return Math.max(0, ...[...r.getClientRects()].map((b) => b.right)); };
    // un renglón alineado a la derecha o al centro se deja a la izquierda en el mismo lugar (así no depende del ancho de la hoja)
    const pin = (x) => {
      const al = getComputedStyle(x).textAlign; if (!/right|center|end/.test(al)) return;
      const r = document.createRange(); r.selectNodeContents(x); const b = [...r.getClientRects()].filter((q) => q.width)[0]; if (!b) return;
      const z = parseFloat(getComputedStyle(p).zoom) || 1; const box = x.getBoundingClientRect(); const cs = getComputedStyle(x);
      x.style.textIndent = Math.max(0, (b.left - box.left) / z - (parseFloat(cs.paddingLeft) || 0)) + 'px'; x.style.textAlign = 'left';
    };
    els.forEach((el, i) => {
      if (!el.textContent.trim() || !M.isChordLine(el.textContent)) return;
      [el, els[i + 1]].forEach((x) => { if (!x) return; pin(x); x.classList.add('keep'); x.style.marginRight = '0'; const e = ext(x); if (e) max = Math.max(max, e - left); });
    });
    p.dataset.keep = max ? Math.ceil(max + 16 + 72) : 0;
  }
  /** Conecta una barra (modo + transportar) con las líneas de acordes de un canto. */
  function wireDocBar(bar, lines, intros) {
    lines.forEach((p) => p.classList.add('chord-line'));
    const nodes = [];
    // acordes pegados («LamRe7», de Word convertidos desde PDF) se separan para poder transportarlos
    const collect = (p, intro) => { const tw = document.createTreeWalker(p, NodeFilter.SHOW_TEXT); let n; while ((n = tw.nextNode())) { if (!intro && n.data.trim()) n.data = M.unglue(n.data); nodes.push({ n, orig: n.data, intro }); } };
    lines.forEach((p) => collect(p, false)); (intros || []).forEach((p) => collect(p, true));
    const firstChord = lines[0].textContent.trim().split(/\s+/).map((t) => t.replace(/^\(|\)$/g, '')).find((t) => M.isChord(t));
    const key = M.parseKey(firstChord);
    const st = { mode: S.settings.docMode || 'chords', semis: 0 };
    const q = (a) => bar.querySelector(`[data-a="${a}"]`);
    const draw = () => {
      lines.forEach((p) => { p.hidden = st.mode === 'lyrics'; });
      $$('[data-dm]', bar).forEach((b) => b.classList.toggle('on', b.dataset.dm === st.mode));
      bar.querySelector('[data-tr]').style.display = st.mode === 'chords' ? '' : 'none';
      const k = M.transposeKey(key, st.semis);
      const flats = k ? M.keyPrefersFlats(k.pc, k.minor) : st.semis < 0;
      nodes.forEach(({ n, orig, intro }) => {
        if (!st.semis) { n.data = orig; return; }
        if (!intro) { n.data = transposeAligned(orig, st.semis, flats); return; }
        // Línea «Introducción: G – D – Em – C • Acompañamiento…»: solo los acordes antes de «•» o «|»
        const cut = orig.search(/[•|]/); const a = cut < 0 ? orig : orig.slice(0, cut); const b = cut < 0 ? '' : orig.slice(cut);
        n.data = a.replace(/(^|[\s:–—-])([A-G][^\s–—,;.]*)/g, (m, pre, tok) => pre + (M.isChord(tok) ? M.transposeChord(tok, st.semis, flats, 'american') : tok)) + b;
      });
      docRelayout();
      const sem = st.semis ? ` (${st.semis > 0 ? '+' : ''}${st.semis})` : '';
      q('key').innerHTML = k ? `${esc(M.keyName(k, S.settings.notation))}<small>${st.semis ? 'transportado' + esc(sem) : 'original'}</small>` : `${st.semis > 0 ? '+' : ''}${st.semis}<small>semitonos</small>`;
    };
    $$('[data-dm]', bar).forEach((b) => { b.onclick = () => { st.mode = b.dataset.dm; draw(); }; });
    q('up').onclick = () => { st.semis = st.semis >= 11 ? 0 : st.semis + 1; draw(); };
    q('down').onclick = () => { st.semis = st.semis <= -11 ? 0 : st.semis - 1; draw(); };
    q('orig').onclick = () => { st.semis = 0; draw(); };
    draw();
  }
  /** Pone arriba de cada canto del documento su barra: «Letra y acordes / Solo letra», transportar y «Editar canto». */
  /** Convierte el texto editado de un canto en párrafos del documento (acordes en su línea, encima de la letra). */
  function docEditedEls(text) {
    return String(text).split('\n').map((l) => {
      const p = document.createElement('p'); p.className = 'doc-edited';
      const t = l.trim();
      if (!t) { p.classList.add('empty'); return p; }
      if (M.isChordLine(l) || (t.length < 45 && LABEL_RE.test(t))) { const b = document.createElement('b'); b.textContent = l; p.appendChild(b); }
      else p.textContent = l;
      return p;
    });
  }
  /** Pone arriba de cada canto del documento su barra: «Letra y acordes / Solo letra», transportar y «Editar canto» (se edita ahí mismo). */
  function docChordControls(paper, d) {
    splitDocLines(paper);
    const edits = d.edits || {};
    const secs = []; let cur = { head: null, name: null, els: [] }; secs.push(cur);
    $$('p, h1, h2, h3, h4, h5, h6', paper).forEach((el, i, all) => {
      // un «título» de Word justo debajo de una línea de acordes es letra (Word convertidos desde PDF)
      const t = el.textContent; const prev = all[i - 1]; const isH = /^H[1-6]$/.test(el.tagName) && !(prev && prev.textContent.trim() && M.isChordLine(prev.textContent));
      if (isSongMark(t, domBold(el), isH)) { cur = { head: el, name: null, els: [] }; secs.push(cur); }
      else if (cur.head && !cur.name && !isH && !cur.els.some((x) => x.textContent.trim()) && isSongName(t, domBold(el))) cur.name = el;
      else cur.els.push(el);
    });
    let marked = secs.filter((s) => s.head && s.els.some((x) => x.textContent.trim()));
    const single = marked.length < 2;
    if (single) marked = [{ head: null, name: null, els: $$('p, h1, h2, h3, h4, h5, h6', paper) }];
    marked.forEach((s) => {
      s.ref = single ? '*' : normTxt((s.name || s.head).textContent);
      // Si Erwin editó este canto, se muestra su versión en lugar de la del archivo
      if (edits[s.ref] != null) {
        const neu = docEditedEls(edits[s.ref]);
        const first = s.els[0];
        if (first) first.before(...neu); else (s.name || s.head).after(...neu);
        s.els.forEach((x) => x.remove());
        s.els = neu; s.edited = true;
      }
      s.lines = s.els.filter((p) => p.textContent.trim() && M.isChordLine(p.textContent));
      s.intros = s.els.filter((p) => /^\s*introducci[oó]n\s*:/i.test(p.textContent));
    });
    const gbar = $('#dChordBar');
    marked.forEach((s) => {
      if (!single && !(s.lines.length || s.name || s.edited || momentoOf(s.head.textContent.replace(/^\s*\d+\s*[.)]\s*/, '').split(/\s+[–—-]\s+/)[0]))) return;
      let bar;
      if (single) { if (!gbar) return; bar = gbar; bar.hidden = false; }
      else { bar = document.createElement('div'); bar.className = 'toolbar doc-song-bar'; (s.name || s.head).after(bar); }
      bar.innerHTML = docBarHtml(s.lines.length > 0) + (s.edited ? '<span class="small muted doc-edited-tag">✎ Editado</span>' : '');
      if (s.lines.length) wireDocBar(bar, s.lines, s.intros);
      bar.querySelector('[data-a="edit"]').onclick = () => openDocEditor(d, s, bar);
      if (S.docFocus === s.ref) { S.docFocus = null; setTimeout(() => bar.scrollIntoView({ block: 'center' }), 50); }
    });
  }
  /** Editor del canto dentro del mismo documento. */
  function openDocEditor(d, s, bar) {
    if (!guardEditor()) return;
    const o = bar.querySelector('[data-a="orig"]'); if (o) o.click();
    const d0 = bar.querySelector('[data-dm="chords"]'); if (d0) d0.click();
    const prev = s.els.map((x) => x.hidden);
    const paperEl = $('#dPaper');
    const lines = paperEl ? unzoomed(paperEl, () => TalCual.elementsText(s.els)) : TalCual.elementsText(s.els);
    while (lines.length && !lines[0].trim()) lines.shift();
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    const box = document.createElement('div'); box.className = 'doc-edit';
    box.innerHTML = `<p class="small"><b>Editando este canto.</b> Escriba cada línea de acordes encima de su letra y use espacios para ponerlos sobre la sílaba. Los cambios se ven en todos los dispositivos; el archivo de Word original no se modifica.</p>
      <textarea spellcheck="false" aria-label="Letra y acordes del canto"></textarea>
      <div class="row" style="margin-top:8px"><button class="btn small" data-e="cancel">Cancelar</button>${s.edited ? '<button class="btn small danger" data-e="reset" title="Volver al texto del archivo de Word">Restaurar original</button>' : ''}<span class="spacer"></span><button class="btn small primary" data-e="save">Guardar cambios</button></div>`;
    const ta = box.querySelector('textarea'); ta.value = M.fixMixedLines(lines.join('\n')); TalCual.attach(ta);
    ta.rows = Math.min(40, Math.max(8, lines.length + 2));
    s.els.forEach((x) => { x.hidden = true; }); bar.hidden = true;
    bar.after(box); ta.focus();
    const store = async (txt) => {
      const nd = { ...d, edits: { ...(d.edits || {}) } };
      if (txt == null) delete nd.edits[s.ref]; else nd.edits[s.ref] = txt;
      if (!Object.keys(nd.edits).length) delete nd.edits;
      await saveDoc(nd, null);
      S.docFocus = s.ref; route();
    };
    box.querySelector('[data-e="cancel"]').onclick = () => { box.remove(); s.els.forEach((x, i) => { x.hidden = prev[i]; }); bar.hidden = false; };
    box.querySelector('[data-e="save"]').onclick = async () => { const t = ta.value.replace(/\s+$/, ''); if (!t.trim()) return toast('El canto no puede quedar vacío'); await store(t); toast('Canto guardado en el documento'); };
    const r = box.querySelector('[data-e="reset"]'); if (r) r.onclick = async () => { if (confirm('¿Volver al texto original del archivo de Word? Se perderán los cambios hechos aquí.')) { await store(null); toast('Se restauró el original'); } };
  }

  routes.documento = (parts) => {
    const d = S.docs.find((x) => x.id === parts[0]);
    if (!d) { view().innerHTML = '<div class="empty-state">Documento no encontrado. <a href="#/documentos">Volver a Documentos</a></div>'; return; }
    const z = S.settings.docZoom || 1;
    view().innerHTML = `<a class="muted small" href="#/documentos">← Documentos</a>
      <h1 style="margin:6px 0">${esc(d.title)}</h1>
      <div class="row" style="margin-bottom:10px">${(d.tiempos || []).filter((t) => TIEMPO[t]).map((t) => `<span class="pill"><span class="dot" style="background:${COLOR_VAR[TIEMPO[t].color]}"></span>${esc(TIEMPO[t].name)}</span>`).join('') || '<span class="pill">Todo el año</span>'}
        <span class="spacer"></span>
        <button class="icon-btn" id="zOut" title="Letra más pequeña">A−</button><button class="icon-btn" id="zIn" title="Letra más grande">A+</button>
        <button class="btn" id="dFs">⛶ Pantalla completa</button><button class="btn" id="dDl">⬇ Descargar</button>
        <button class="btn primary editor-only" id="dSong" title="Crea un canto con esta letra y acordes, con transportador y «Solo letra»">♪ Convertir en canto</button><button class="btn editor-only" id="dEdit">Editar documento</button><button class="btn danger editor-only" id="dDel">Eliminar</button></div>
      ${d.notes ? `<p class="muted" style="white-space:pre-wrap">${esc(d.notes)}</p>` : ''}
      <div class="toolbar" id="dChordBar" hidden></div>
      <div class="docx-stage" id="dStage"><div class="docx-paper" id="dPaper" style="font-size:${z}em"><p style="color:#777">Abriendo documento…</p></div></div>`;
    let buf = null;
    // La hoja se dibuja como en Word (mismo ancho, sangrías y tabulaciones) y se achica para que quepa en la pantalla
    const fitPaper = () => {
      const p = $('#dPaper'), st = $('#dStage'); if (!p || !st || !p.classList.contains('layout')) return;
      const full = Number(p.dataset.full) || 700, keep = Number(p.dataset.keep) || 0;
      const avail = st.clientWidth - (document.fullscreenElement ? 40 : 0);
      const w = full <= avail ? full : Math.min(full, Math.max(keep, avail));
      p.style.width = w + 'px'; p.classList.toggle('narrow', w < full);
      const z = Math.max(0.3, Math.min(1, avail / w) * (S.settings.docZoom || 1));
      p.style.zoom = z.toFixed(3); p.style.setProperty('--pz', z.toFixed(3));
    };
    getDocFile(d).then(async (b) => {
      buf = b;
      const { html, hasImages, page } = await Docx.toHtml(b, { layout: true });
      const p = $('#dPaper'); if (!p) return;
      p.classList.add('layout'); p.dataset.deftab = page.defTab;
      p.dataset.full = Math.ceil(page.textPt * 4 / 3 + 2 * 36);
      p.style.fontSize = ''; p.style.width = p.dataset.full + 'px';
      p.innerHTML = (hasImages ? '<p class="doc-note">Este documento tiene imágenes; para verlas use «Descargar».</p>' : '') + (html || '<p style="color:#777">(Documento vacío)</p>');
      splitDocLines(p); TalCual.layoutTabs(p); TalCual.splitRows(p); TalCual.layoutTabs(p);
      docChordControls(p, d);
      markKeep(p);
      fitPaper();
    }).catch((e) => { const p = $('#dPaper'); if (p) p.innerHTML = `<p class="doc-note">${esc(e.message)}</p>`; });
    const zoom = (k) => { S.settings.docZoom = Math.min(2.4, Math.max(0.5, Math.round(((S.settings.docZoom || 1) + k) * 10) / 10)); saveSettings(); const p = $('#dPaper'); if (p.classList.contains('layout')) fitPaper(); else p.style.fontSize = S.settings.docZoom + 'em'; };
    $('#zIn').onclick = () => zoom(0.1); $('#zOut').onclick = () => zoom(-0.1);
    window.addEventListener('resize', fitPaper); document.addEventListener('fullscreenchange', fitPaper);
    S.cleanup.push(() => { window.removeEventListener('resize', fitPaper); document.removeEventListener('fullscreenchange', fitPaper); });
    const stage = $('#dStage');
    $('#dFs').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else if (stage.requestFullscreen) stage.requestFullscreen().catch(() => toast('Pantalla completa no disponible')); else toast('Pantalla completa no disponible en este navegador'); };
    S.cleanup.push(() => { if (document.fullscreenElement) document.exitFullscreen(); });
    $('#dDl').onclick = async () => {
      try { download(d.fileName || d.title + '.docx', buf || await getDocFile(d), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'); } catch (e) { toast(e.message); }
    };
    $('#dEdit').onclick = () => docModal(d);
    $('#dSong').onclick = async () => {
      try {
        const cands = await songsFromFile(buf || await getDocFile(d), d.fileName || d.title + '.docx', { tiempos: (d.tiempos || []).slice() }, d.edits);
        if (cands.length === 1 && d.title) cands[0].song.title = d.title;
        cands.forEach((x) => { x.song.docRef = d.id + '|' + x.ref; });
        const songs = await pickSongs(cands);
        if (!songs.length) return;
        for (const s of songs) await saveSong(s);
        toast(songs.length > 1 ? songs.length + ' cantos creados' : 'Canto creado: revise y guarde');
        location.hash = songs.length > 1 ? '#/biblioteca' : '#/editar/' + songs[0].id;
      } catch (e) { toast(e.message); }
    };
    $('#dDel').onclick = async () => { if (confirm(`¿Eliminar el documento «${d.title}»? Se quitará también de los celulares del coro.`)) { await deleteDoc(d.id); toast('Documento eliminado'); location.hash = '#/documentos'; } };
  };

  /* ---------- Impresión / PDF ---------- */
  routes.imprimir = (parts, params) => {
    const mode = params.modo || 'acordes';
    let title = '', subtitle = '', items = [];
    if (parts[0] === 'repertorio') {
      const sl = S.setlists.find((x) => x.id === parts[1]); if (!sl) return;
      title = sl.name; subtitle = [sl.date ? fmtDate(sl.date) : '', sl.celebration && sl.celebration !== sl.name ? sl.celebration : ''].filter(Boolean).join(' · ');
      items = sl.items.map((i) => ({ s: S.byId.get(i.songId), t: i.transpose || 0, m: i.momento })).filter((x) => x.s);
    } else {
      const s = S.byId.get(parts[1]); if (!s) return;
      items = [{ s, t: Number(params.t) || 0 }];
    }
    const songHTML = (x, idx) => {
      const flats = keyFlatsFor(x.s, x.t);
      const k = M.parseKey(x.s.key);
      return `<div class="ps ${idx > 0 && mode === 'acordes' ? 'break' : ''}"><h2>${idx >= 0 && items.length > 1 ? idx + 1 + '. ' : ''}${esc(x.s.title)}</h2>
        <div class="small" style="color:#555">${[x.m && MOMENTO[x.m] ? MOMENTO[x.m].name : '', mode === 'acordes' && k ? 'Tono: ' + M.keyName(M.transposeKey(k, x.t), S.settings.notation) : '', x.s.author, x.s.composer && x.s.composer !== x.s.author ? 'Música: ' + x.s.composer : ''].filter(Boolean).map(esc).join(' · ')}</div>
        <div class="song-body ${mode === 'letra' ? 'lyrics-mode' : ''}">${renderLyrics(x.s.lyrics, { mode: mode === 'acordes' ? 'chords' : 'lyrics', semis: x.t, capo: 0, flats, notation: S.settings.notation })}</div></div>`;
    };
    view().innerHTML = `<div class="row no-print" style="margin-bottom:14px"><button class="btn" onclick="history.back()">← Volver</button><span class="spacer"></span><span class="muted small">En el diálogo elija «Guardar como PDF»</span><button class="btn primary" id="doPrint">Imprimir / Guardar PDF</button></div>
      <div class="print-doc">${title ? `<h1>${esc(title)}</h1><div style="color:#555;margin-bottom:16px">${esc(subtitle)}</div>` : ''}
      ${mode === 'indice' ? `<table class="tbl">${items.map((x, i) => `<tr><td>${i + 1}</td><td>${esc(x.m && MOMENTO[x.m] ? MOMENTO[x.m].name : '')}</td><td><b>${esc(x.s.title)}</b></td><td>${esc((() => { const k = M.parseKey(x.s.key); return k ? M.keyName(M.transposeKey(k, x.t), S.settings.notation) : ''; })())}</td></tr>`).join('')}</table>` : items.map((x, i) => songHTML(x, items.length > 1 ? i : -1)).join('')}
      <p style="color:#888;font-size:8pt;margin-top:24px">Cantoral Litúrgico · ${esc(new Date().toLocaleDateString('es-EC'))}</p></div>`;
    if (mode !== 'indice' && items.length) packPrint($('.print-doc', view()));
    $('#doPrint').onclick = () => window.print();
  };
  /**
   * Acomoda los cantos en hojas: si dos caben uno al lado del otro van en dos columnas
   * (primero la columna izquierda, luego la derecha), siempre en el orden de la misa.
   * Un canto con renglones muy largos va a lo ancho de la hoja. Un canto largo se reparte en dos columnas
   * (y si hace falta con la letra un poco más pequeña) para que entre en una hoja. No cambia ningún canto.
   */
  function packPrint(doc) {
    const W = 700, H = 930, GAP = 22, COL = (W - GAP) / 2, MINPT = 10; // hoja carta o A4 con márgenes de 12 mm
    const songs = $$(':scope > .ps', doc); if (!songs.length) return;
    const head = [...doc.children].filter((e) => !e.classList.contains('ps') && e.tagName !== 'P');
    const foot = [...doc.children].filter((e) => e.tagName === 'P');
    // medir cada canto: ancho natural (sin cortar renglones) y alto a lo ancho de una columna
    const box = document.createElement('div'); box.className = 'print-doc pp-measure';
    box.style.cssText = `position:absolute;left:-30000px;top:0;width:${W}px;padding:0;visibility:hidden`;
    document.body.appendChild(box);
    const headH = (() => { head.forEach((e) => box.appendChild(e.cloneNode(true))); const h = box.getBoundingClientRect().height; box.innerHTML = ''; return h; })();
    const solo = songs.length === 1;
    const sizeOf = (c, pt) => { c.querySelector('.song-body').style.setProperty('--lyric-size', pt + 'pt'); return c.getBoundingClientRect().height + 18; };
    // tamaño de letra (de mayor a 9 pt) con el que el canto entra en una hoja; null si no entra
    const fitPt = (c, from) => { for (let pt = from; pt >= 9; pt = Math.round((pt - 0.5) * 10) / 10) if (sizeOf(c, pt) <= H) return pt; return null; };
    const info = songs.map((el) => {
      el.classList.remove('break');
      const c = el.cloneNode(true); c.style.width = 'max-content'; c.style.display = 'flow-root'; box.appendChild(c);
      // solo los renglones «tal cual» (acordes encima de la letra) no se pueden cortar; el resto se acomoda solo
      const natural = Math.max(0, ...[...c.querySelectorAll('.ln.raw')].map((x) => x.scrollWidth));
      c.style.maxWidth = 'none';
      const colPt = natural > COL ? Math.floor(12 * COL / natural * 10) / 10 : 12; // tamaño para media hoja
      const widePt = natural > W ? Math.max(7, Math.floor(12 * W / natural * 10) / 10) : 12; // tamaño a lo ancho
      const r = (kind, pt, h) => { c.remove(); return { el, kind, half: kind === 'half', pt, h }; };
      if (colPt >= MINPT && !solo) { c.style.width = COL + 'px'; const h = sizeOf(c, colPt); if (h <= H) return r('half', colPt, h); }
      c.style.width = W + 'px';
      // canto largo: se reparte en dos columnas dentro de la hoja (ocupa la mitad de alto)
      if (solo) { const h = sizeOf(c, widePt); if (h <= H) return r('full', widePt, h); } // un solo canto que entra: a lo ancho, como siempre
      if (colPt >= MINPT) { c.classList.add('pp-split'); const h = sizeOf(c, colPt); if (h <= H) return r('split', colPt, h); c.classList.remove('pp-split'); }
      const hw = sizeOf(c, widePt); if (hw <= H) return r('full', widePt, hw);
      // si aún no entra en una hoja, la letra se achica un poco
      if (colPt >= 9) {
        c.classList.add('pp-split');
        const pt = fitPt(c, colPt); if (pt) return r('split', pt, sizeOf(c, pt));
        c.classList.remove('pp-split');
      }
      const pt = fitPt(c, widePt); if (pt) return r('full', pt, sizeOf(c, pt));
      return r('full', widePt, hw); // no entra en una hoja ni achicado: sigue en la siguiente, a su tamaño
    });    box.remove();
    // repartir en hojas: franjas de dos columnas o cantos a lo ancho
    const pages = []; let page = null, band = null, used = 0;
    const newPage = () => { page = { bands: [], first: !pages.length }; pages.push(page); band = null; used = page.first ? headH : 0; };
    const closeBand = () => { if (band) { used += Math.max(band.h[0], band.h[1]); band = null; } };
    newPage();
    for (const s of info) {
      if (!s.half || s.h > H) { // a lo ancho (y si es más largo que una hoja, sigue en la siguiente)
        closeBand();
        if (used > (page.first ? headH : 0) && used + Math.min(s.h, H) > H) newPage();
        page.bands.push({ full: s }); used += s.h; if (used > H) newPage();
        continue;
      }
      if (!band) { if (used + s.h > H) newPage(); band = { cols: [[], []], h: [0, 0], c: 0 }; page.bands.push(band); }
      if (band.h[band.c] + s.h > H - used) {
        if (band.c === 0 && s.h <= H - used) band.c = 1; // pasa a la columna derecha
        else { newPage(); band = { cols: [[], []], h: [0, 0], c: 0 }; page.bands.push(band); }
      }
      band.cols[band.c].push(s); band.h[band.c] += s.h;
    }
    closeBand();
    // en cada franja, los cantos se reparten parejo entre las dos columnas, sin cambiar el orden
    pages.forEach((p) => p.bands.forEach((b) => {
      if (b.full) return;
      const all = b.cols[0].concat(b.cols[1]); if (all.length < 2) return;
      let best = 1, bestH = Infinity;
      for (let k = 1; k < all.length; k++) {
        const hl = all.slice(0, k).reduce((a, s) => a + s.h, 0), hr = all.slice(k).reduce((a, s) => a + s.h, 0);
        if (Math.max(hl, hr) < bestH) { bestH = Math.max(hl, hr); best = k; }
      }
      b.cols = [all.slice(0, best), all.slice(best)];
    }));
    // armar las hojas
    const out = document.createDocumentFragment();
    pages.filter((p) => p.bands.length).forEach((p, i) => {
      const pg = document.createElement('div'); pg.className = 'pp-page';
      if (i === 0) head.forEach((e) => pg.appendChild(e));
      for (const b of p.bands) {
        const d = document.createElement('div');
        if (b.full) { d.className = 'pp-band one'; if (b.full.kind === 'split') b.full.el.classList.add('pp-split'); if (b.full.pt < 12) b.full.el.querySelector('.song-body').style.setProperty('--lyric-size', b.full.pt + 'pt'); d.appendChild(b.full.el); }
        else {
          d.className = 'pp-band two';
          b.cols.forEach((col) => { const c = document.createElement('div'); c.className = 'pp-col'; col.forEach((s) => { if (s.pt < 12) s.el.querySelector('.song-body').style.setProperty('--lyric-size', s.pt + 'pt'); c.appendChild(s.el); }); d.appendChild(c); });
        }
        pg.appendChild(d);
      }
      out.appendChild(pg);
    });
    doc.innerHTML = ''; doc.appendChild(out); foot.forEach((e) => doc.lastElementChild.appendChild(e));
    doc.classList.add('packed');
  }

  /* ---------- Calendario ---------- */
  routes.calendario = (parts) => {
    const now = new Date();
    if (parts[0] && /^\d{4}-\d{2}-\d{2}$/.test(parts[0])) { const [y, m] = parts[0].split('-').map(Number); S.cal = { y, m, sel: parts[0] }; }
    if (!S.cal) S.cal = { y: now.getFullYear(), m: now.getMonth() + 1, sel: todayKey() };
    drawCalendar();
  };
  function drawCalendar() {
    const { y, m, sel } = S.cal;
    const first = new Date(y, m - 1, 1); const startDow = first.getDay(); const daysIn = new Date(y, m, 0).getDate();
    const tk = todayKey();
    let cells = '';
    ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].forEach((d) => { cells += `<div class="dow">${d}</div>`; });
    for (let i = 0; i < startDow; i++) cells += '<div></div>';
    for (let d = 1; d <= daysIn; d++) {
      const k = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const day = getDay(k);
      const big = /Solemnidad|Fiesta|Triduo|Celebración principal/.test(day.rankLabel);
      cells += `<button class="cal-cell ${day.isSunday ? 'sun' : ''} ${big ? 'big' : ''} ${k === tk ? 'today' : ''} ${k === sel ? 'sel' : ''}" data-k="${k}" title="${esc(day.celebration)}">
        <span class="num">${d}</span><div class="nm">${esc(day.kind === 'temporal' && !day.isSunday && !big ? (day.optional[0] ? day.optional[0].name : '') : day.celebration)}</div><span class="bar" style="background:${COLOR_VAR[day.color]}"></span></button>`;
    }
    const d0 = getDay(`${y}-${String(m).padStart(2, '0')}-01`);
    view().innerHTML = `<div class="cal-head"><h1 style="margin:0;text-transform:capitalize">${MONTHS[m - 1]} ${y}</h1><span class="spacer"></span>
      <button class="icon-btn" id="cPrevY" title="Año anterior">«</button><button class="icon-btn" id="cPrev" title="Mes anterior">‹</button>
      <button class="btn" id="cToday">Hoy</button><button class="icon-btn" id="cNext" title="Mes siguiente">›</button><button class="icon-btn" id="cNextY" title="Año siguiente">»</button>
      <input type="date" id="cGo" value="${sel}" title="Ir a una fecha"></div>
      <p class="muted small" style="margin-top:0">Año litúrgico ${d0.litYear - 1}–${d0.litYear} · Ciclo dominical ${d0.cycle} · Año ferial ${d0.ferialYear}</p>
      <div class="cal-layout"><div class="cal-grid">${cells}</div><div id="dayPanel"></div></div>`;
    const go = (y2, m2, s2) => { if (m2 < 1) { y2--; m2 = 12; } if (m2 > 12) { y2++; m2 = 1; } S.cal = { y: y2, m: m2, sel: s2 || S.cal.sel }; drawCalendar(); };
    $('#cPrev').onclick = () => go(y, m - 1); $('#cNext').onclick = () => go(y, m + 1);
    $('#cPrevY').onclick = () => go(y - 1, m); $('#cNextY').onclick = () => go(y + 1, m);
    $('#cToday').onclick = () => { const n = new Date(); go(n.getFullYear(), n.getMonth() + 1, todayKey()); };
    $('#cGo').onchange = (e) => { if (e.target.value) { const [yy, mm] = e.target.value.split('-').map(Number); go(yy, mm, e.target.value); } };
    $('.cal-grid').onclick = (e) => { const c = e.target.closest('[data-k]'); if (c) { S.cal.sel = c.dataset.k; $$('.cal-cell').forEach((x) => x.classList.toggle('sel', x === c)); drawDayPanel(c.dataset.k); } };
    drawDayPanel(sel);
  }
  function drawDayPanel(k) {
    const day = getDay(k);
    const sets = S.setlists.filter((x) => x.date === k);
    $('#dayPanel').innerHTML = `<div class="card" style="border-top:6px solid ${COLOR_VAR[day.color]}">
      <div class="muted small" style="text-transform:capitalize">${esc(fmtDate(k))}</div>
      <h2 style="margin:6px 0">${esc(day.celebration)}</h2>
      <div class="row" style="margin-bottom:10px"><span class="pill"><span class="dot" style="background:${COLOR_VAR[day.color]}"></span>${COLOR_NAME[day.color]}</span><span class="pill">${esc(day.rankLabel)}</span><span class="pill">${esc(day.seasonName)}${day.week ? ' · semana ' + day.week : ''}</span></div>
      ${day.kind === 'santoral' ? `<p class="small muted" style="margin:4px 0">Día del tiempo: ${esc(day.temporalName)}</p>` : ''}
      ${day.optional.map((c) => `<p class="small" style="margin:4px 0">Memoria libre: ${esc(c.name)}</p>`).join('')}
      ${day.commemorations.map((c) => `<p class="small" style="margin:4px 0">Conmemoración posible: ${esc(c.name)}</p>`).join('')}
      ${day.note ? `<p class="warn">${esc(day.note)}</p>` : ''}
      <div class="info-grid" style="margin:10px 0"><div><b>Ciclo dominical</b>${day.cycle}</div><div><b>Año ferial</b>${day.ferialYear}</div></div>
      <div class="row"><a class="btn" href="#/lecturas/${k}">Abrir lecturas en grande</a>
      ${sets.length ? sets.map((x) => `<a class="btn" href="#/repertorio/${x.id}">Repertorio: ${esc(x.name)}</a>`).join('') : `<button class="btn primary editor-only" id="mkSet">Crear repertorio</button>`}</div>
      <h3 style="margin-top:16px">Lecturas del día</h3><div id="dayLect"></div>
      <p class="muted small">Si su diócesis celebra un propio, verifique con el Ordo local.</p>
      <h3 style="margin-top:16px">Cantos recomendados</h3>${recommendHTML(day, 3)}</div>`;
    const mk = $('#mkSet'); if (mk) mk.onclick = () => createSetlistForDay(k, true);
    renderLect($('#dayLect'), k, () => !!$('#dayLect') && S.cal && S.cal.sel === k);
  }

  /* ---------- Lecturas del día (dentro de la app) ---------- */
  // Fuente: el «Reader» de Evangelizo.org, hecho para mostrar las lecturas en otros sitios (español, calendario romano).
  // Solo entrega fechas cercanas (unos 30 días antes y después de hoy). Cada fecha consultada se guarda
  // en este dispositivo para verla después sin internet, y al abrir la app se guardan las de los próximos 30 días.
  const LECT_URL = 'https://feed.evangelizo.org/v2/reader.php?type=all&lang=SP&date=';
  const LECT_ORD = ['Primera', 'Segunda', 'Tercera', 'Cuarta', 'Quinta', 'Sexta', 'Séptima', 'Octava', 'Novena', 'Décima'];
  const lectTxt = (s) => new DOMParser().parseFromString('<div>' + String(s).replace(/\r?\n/g, ' ').replace(/<br\s*\/?>/gi, '\n') + '</div>', 'text/html').body.textContent;
  /** Convierte la respuesta de la fuente en { title, items: [{ label, book, ref, text }] } (solo texto, nunca HTML ajeno). */
  function parseLect(html) {
    if (!html || /^\s*<!DOCTYPE|<html/i.test(html)) return null;
    const chunks = html.split(/<br\s*\/?>\s*<br\s*\/?>\s*<br\s*\/?>/i).map((x) => x.trim()).filter(Boolean);
    if (!chunks.length) return null;
    let title = '';
    const m0 = chunks[0].match(/^([\s\S]*?)<br\s*\/?>\s*<br\s*\/?>([\s\S]*)$/i);
    if (m0 && !/<font/i.test(m0[1])) { title = lectTxt(m0[1]).trim(); chunks[0] = m0[2].trim(); }
    const items = [];
    for (const c of chunks) {
      const m = c.match(/^([\s\S]*?)<br\s*\/?>([\s\S]*)$/i); if (!m) continue;
      const fm = m[1].match(/<font[^>]*>([\s\S]*?)<\/font>/i);
      const book = lectTxt(m[1].replace(/<font[\s\S]*<\/font>/i, '')).replace(/\s+/g, ' ').trim();
      const ref = fm ? lectTxt(fm[1]).trim().replace(/\.$/, '') : '';
      const text = lectTxt(m[2]).replace(/[ \t]*\n[ \t]*/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
      if (book || text) items.push({ book, ref, text });
    }
    let n = 0;
    items.forEach((it) => { it.label = /^Salmo/i.test(it.book) ? 'Salmo responsorial' : /^Evangelio/i.test(it.book) ? 'Evangelio' : (LECT_ORD[n++] || 'Otra') + ' lectura'; });
    return items.length ? { title, items } : null;
  }
  /** Lecturas de una fecha (AAAA-MM-DD): las guardadas en este dispositivo o, con internet, de la fuente. */
  async function getLect(k, fresh) {
    const saved = await DB.getKV('lect:' + k, null);
    if (saved && !fresh) return saved;
    const err = (code) => Object.assign(new Error(code), { code });
    if (!navigator.onLine) { if (saved) return saved; throw err('offline'); }
    let r; try { r = await fetch(LECT_URL + k.replace(/-/g, ''), { cache: 'no-store' }); } catch (e) { if (saved) return saved; throw err('offline'); }
    if (!r.ok) { if (saved) return saved; throw err('error'); }
    const p = parseLect(await r.text());
    if (!p) { if (saved) return saved; throw err('range'); }
    p.date = k; p.at = Date.now();
    await DB.setKV('lect:' + k, p);
    return p;
  }
  /** Con internet, guarda una vez al día las lecturas de hoy y de los próximos 30 días (para tenerlas sin conexión). */
  async function prefetchLect() {
    if (!navigator.onLine || (await DB.getKV('lectPrefetch', '')) === todayKey()) return;
    const d = new Date(); let ok = 0;
    for (let i = 0; i <= 30; i++) {
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      d.setDate(d.getDate() + 1);
      if (await DB.getKV('lect:' + k, null)) { ok++; continue; }
      try { await getLect(k); ok++; } catch (e) { if (e.code === 'offline') return; }
      await new Promise((r) => setTimeout(r, 400)); // sin apuro: no cargar la fuente
    }
    if (ok) await DB.setKV('lectPrefetch', todayKey());
  }
  const LECT_MSG = {
    offline: 'Sin conexión: las lecturas de esta fecha todavía no están guardadas en este dispositivo. Se pueden ver sin internet las fechas que ya se abrieron y los próximos 30 días (se guardan solos al abrir la app con internet).',
    range: 'La fuente de las lecturas solo entrega fechas cercanas: desde unos 30 días antes hasta 30 días después de hoy. Esta fecha no está disponible todavía (o ya pasó y no se guardó en este dispositivo).',
    error: 'No se pudieron cargar las lecturas en este momento. Intente de nuevo en unos minutos.',
  };
  /** Dibuja las lecturas de la fecha k dentro de el (se ignora si mientras tanto se eligió otra fecha). */
  async function renderLect(el, k, stillWanted) {
    el.innerHTML = '<p class="muted small">Cargando lecturas…</p>';
    let p;
    try { p = await getLect(k); } catch (e) { if (!stillWanted || stillWanted()) el.innerHTML = `<p class="muted small lect-msg">${esc(LECT_MSG[e.code] || LECT_MSG.error)}</p>`; return; }
    if (stillWanted && !stillWanted()) return;
    el.innerHTML = `<div class="lect">${p.title ? `<p class="small muted lect-src">Lecturas de: <b>${esc(p.title)}</b></p>` : ''}
      ${p.items.map((it) => `<section class="lect-item"><h3>${esc(it.label)}</h3><div class="lect-ref">${esc(it.book)}${it.ref ? ' ' + esc(it.ref) : ''}</div><div class="lect-text">${esc(it.text)}</div></section>`).join('')}
      <p class="small muted lect-credit">Texto de las lecturas: evangelizo.org</p></div>`;
  }
  routes.lecturas = (parts) => {
    const k = parts[0] && /^\d{4}-\d{2}-\d{2}$/.test(parts[0]) ? parts[0] : todayKey();
    const day = getDay(k);
    const shift = (n) => { const [y, m, d] = k.split('-').map(Number); const x = new Date(y, m - 1, d + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    view().innerHTML = `<div class="lect-page">
      <div class="row lect-nav"><a class="icon-btn" href="#/lecturas/${shift(-1)}" title="Día anterior" aria-label="Día anterior">‹</a>
        <input type="date" id="lGo" value="${k}" title="Elegir fecha" aria-label="Elegir fecha">
        <a class="icon-btn" href="#/lecturas/${shift(1)}" title="Día siguiente" aria-label="Día siguiente">›</a>
        <a class="btn small" href="#/lecturas/${todayKey()}">Hoy</a><span class="spacer"></span><a class="btn small" href="#/calendario/${k}">Ver en el calendario</a></div>
      <div class="card" style="border-top:6px solid ${COLOR_VAR[day.color]}">
        <div class="muted small" style="text-transform:capitalize">${esc(fmtDate(k))}</div>
        <h1 style="margin:6px 0">${esc(day.celebration)}</h1>
        <div class="row"><span class="pill"><span class="dot" style="background:${COLOR_VAR[day.color]}"></span>${COLOR_NAME[day.color]}</span><span class="pill">${esc(day.seasonName)}</span><span class="pill">Ciclo ${day.cycle}</span><span class="pill">Año ${day.ferialYear}</span></div>
        <div id="lectBox" style="margin-top:12px"></div></div></div>`;
    $('#lGo').onchange = (e) => { if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) location.hash = '#/lecturas/' + e.target.value; };
    renderLect($('#lectBox'), k, () => location.hash.startsWith('#/lecturas') && ($('#lGo') || {}).value === k);
  };

  /* ---------- Ajustes y respaldo ---------- */
  routes.ajustes = () => {
    const st = S.settings;
    const opt = (v, l, cur) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(l)}</option>`;
    const editor = isEditor(); const gh = Cloud.kind() === 'github';
    view().innerHTML = `<h1>Ajustes</h1>
      <div class="grid2" style="margin-bottom:14px">
        <div class="card"><h3>Usuario y sincronización</h3>
          <p>Sesión: <b>${esc(S.user)}</b> · ${editor ? 'puede agregar y editar cantos' : 'solo lectura'}</p>
          <p class="small" id="syncState2"></p>
          ${!Cloud.enabled() ? '<p class="warn">La sincronización no está configurada: los datos quedan solo en este dispositivo. Siga la guía <b>GUIA-CONFIGURACION.md</b> para que los cambios de Erwin lleguen a todos.</p>' : ''}
          ${editor && Cloud.enabled() ? `<label class="field">${gh ? 'Token de GitHub' : 'Clave de edición'} (solo en los dispositivos de los editores)<input type="password" id="sKey" value="${esc(Sync.editKey)}" autocomplete="off" placeholder="${gh ? 'github_pat_…' : 'La misma que puso en Supabase'}"></label>
            <div class="row" style="margin-top:8px"><button class="btn" id="sKeyOk">Guardar y comprobar</button><button class="btn primary" id="sPub">Publicar toda mi biblioteca</button></div>
            <p class="small muted">${gh ? 'El token' : 'La clave'} se escribe una sola vez en cada dispositivo de un editor (${esc(EDITORS.join(', '))}). Sin ${gh ? 'él' : 'ella'}, nadie puede cambiar los cantos de los demás aunque entre como editor.${gh ? ' Los cambios llegan a los celulares del coro en 1 a 5 minutos.' : ''}</p>` : ''}
          <div class="row" style="margin-top:10px">${Cloud.enabled() ? '<button class="btn" id="sPull">Buscar cambios ahora</button>' : ''}<button class="btn" id="sLogout">Cerrar sesión</button></div>
          <div id="sPend"></div>
        </div>
        <div class="card"><h3>Instalar la aplicación</h3>
          <p class="small">Instálela para abrirla como una app, con su propio ícono y sin conexión.</p>
          <button class="btn primary" id="sInstall" ${S.installEvt ? '' : 'hidden'}>⬇ Instalar Cantoral</button>
          <ul class="small" style="padding-left:18px;margin-bottom:0">
            <li><b>PC (Chrome o Edge):</b> botón «Instalar» de arriba, o el ícono ⊕ al final de la barra de direcciones.</li>
            <li><b>Android (Chrome):</b> menú ⋮ → «Instalar aplicación» o «Agregar a pantalla principal».</li>
            <li><b>iPhone (Safari):</b> botón Compartir □↑ → «Agregar a inicio».</li>
          </ul>
          ${/^https:|^http:\/\/localhost/.test(location.href) ? '' : '<p class="warn">Para instalarla en el celular, la app debe estar publicada en una dirección https:// (vea la guía, paso 3).</p>'}
        </div>
      </div>
      <div class="grid2">
        <div class="card"><h3>Apariencia</h3>
          <label class="field">Tema<select id="sTheme">${opt('dark', 'Oscuro', st.theme)}${opt('light', 'Claro', st.theme)}</select></label><br>
          <label class="field">Notación de acordes<select id="sNot">${opt('american', 'Americana (C D E F G A B)', st.notation)}${opt('latin', 'Latina (Do Re Mi Fa Sol La Si)', st.notation)}</select></label><br>
        </div>
        <div class="card"><h3>Calendario litúrgico</h3>
          <p class="small muted">Por defecto se aplican las prácticas habituales en Ecuador. Verifique con el Ordo de la Conferencia Episcopal Ecuatoriana y ajuste si es necesario.</p>
          <label class="small"><input type="checkbox" id="sEpi" ${st.epiphanySunday ? 'checked' : ''}> Epifanía trasladada al domingo (2-8 de enero)</label><br>
          <label class="small"><input type="checkbox" id="sAsc" ${st.ascensionSunday ? 'checked' : ''}> Ascensión trasladada al VII domingo de Pascua</label><br>
          <label class="small"><input type="checkbox" id="sCor" ${st.corpusSunday ? 'checked' : ''}> Corpus Christi trasladado al domingo</label><br>
          <label class="small"><input type="checkbox" id="sEcu" ${st.ecuador ? 'checked' : ''}> Incluir celebraciones propias de Ecuador</label><br><br>

        </div>
      </div>
      <div class="card" style="margin-top:14px"><h3>Celebraciones locales (diócesis, parroquia, patronales)</h3>
        <p class="small muted">Agregue fiestas patronales o del propio diocesano. Reemplazan a las memorias o fiestas del calendario general en esa fecha y siguen las reglas de precedencia.</p>
        <table class="tbl"><thead><tr><th>Fecha</th><th>Celebración</th><th>Rango</th><th>Color</th><th></th></tr></thead><tbody>
        ${C.ECUADOR.map((c) => `<tr><td>${c.d}/${c.m}</td><td>${esc(c.name)} <span class="muted small">(propio de Ecuador)</span></td><td>${esc(c.r)}</td><td>${COLOR_NAME[c.color]}</td><td></td></tr>`).join('')}
        ${S.celebrations.map((c, i) => `<tr><td>${c.d}/${c.m}</td><td>${esc(c.name)}</td><td>${esc(c.r)}</td><td>${COLOR_NAME[c.color] || c.color}</td><td><button class="btn small danger editor-only" data-delc="${i}">Quitar</button></td></tr>`).join('')}
        </tbody></table>
        <div class="row editor-only" style="margin-top:10px"><input type="number" id="cD" min="1" max="31" placeholder="Día" style="width:70px"><input type="number" id="cM" min="1" max="12" placeholder="Mes" style="width:70px">
          <input type="text" id="cN" placeholder="Nombre de la celebración" style="flex:1;min-width:200px">
          <select id="cR">${opt('S', 'Solemnidad', 'F')}${opt('F', 'Fiesta', 'F')}${opt('M', 'Memoria obligatoria', 'F')}${opt('m', 'Memoria libre', 'F')}</select>
          <select id="cC">${Object.entries(COLOR_NAME).map(([k, v]) => opt(k, v, 'blanco')).join('')}</select>
          <select id="cT">${opt('santo', 'Santo', 'santo')}${opt('mariana', 'Mariana', '')}${opt('senor', 'Del Señor', '')}</select>
          <button class="btn primary" id="cAdd">Agregar</button></div>
      </div>
      <div class="card editor-only" style="margin-top:14px"><h3>Respaldo y datos</h3>
        <p class="small">Los datos se guardan en este dispositivo (IndexedDB del navegador) y persisten al cerrar la app. Exporte respaldos periódicamente para no perderlos y para pasarlos a otro equipo.</p>
        <div class="row"><button class="btn primary" id="bExp">Descargar respaldo completo (.json)</button>
        <a class="btn" href="#/importar">Restaurar / importar respaldo</a>
        <button class="btn" id="bSeed">Restaurar biblioteca inicial</button>
        <button class="btn danger" id="bWipe">Borrar todos los datos…</button></div>
        <p class="small muted" id="storageInfo"></p>
      </div>
      <div class="card" style="margin-top:14px"><h3>Acerca del contenido</h3>
        <p class="small">La biblioteca inicial está toda en español: textos del Ordinario de la Misa, aclamaciones y respuestas litúrgicas, cantos tradicionales de dominio público y traducciones propias de antífonas latinas antiguas. Los acordes son una armonización sugerida propia de la aplicación. Las fechas del calendario se calculan con las normas del año litúrgico; las lecturas se enlazan a una fuente externa y no se copian.</p></div>`;
    const set = (k, v, re) => { st[k] = v; saveSettings(); if (re) applyTheme(); toast('Ajuste guardado'); };
    $('#sTheme').onchange = (e) => set('theme', e.target.value, true);
    $('#sNot').onchange = (e) => set('notation', e.target.value);
    $('#sEpi').onchange = (e) => set('epiphanySunday', e.target.checked, true);
    $('#sAsc').onchange = (e) => set('ascensionSunday', e.target.checked, true);
    $('#sCor').onchange = (e) => set('corpusSunday', e.target.checked, true);
    $('#sEcu').onchange = (e) => set('ecuador', e.target.checked, true);

    $('#cAdd').onclick = async () => {
      const d = Number($('#cD').value), m = Number($('#cM').value), name = $('#cN').value.trim();
      if (!name || !(m >= 1 && m <= 12) || !(d >= 1 && d <= new Date(2024, m, 0).getDate())) return toast('Complete día, mes y nombre válidos');
      S.celebrations.push({ m, d, name, r: $('#cR').value, color: $('#cC').value, type: $('#cT').value, region: 'local' });
      await saveCelebrations(); applyTheme(); toast('Celebración agregada'); routes.ajustes();
    };
    view().onclick = async (e) => { const b = e.target.closest('[data-delc]'); if (!b) return; if (!guardEditor()) return; S.celebrations.splice(Number(b.dataset.delc), 1); await saveCelebrations(); applyTheme(); routes.ajustes(); };
    S.cleanup.push(() => { view().onclick = null; });
    $('#bExp').onclick = async () => {
      const docs = [];
      for (const d of S.docs) { let b64 = null; try { b64 = Cloud.b64(await getDocFile(d)); } catch (e) { /* sin archivo */ } docs.push({ ...d, b64 }); }
      const data = { app: 'cantoral-liturgico', version: 1, exportedAt: new Date().toISOString(), songs: S.songs.map(clean), setlists: S.setlists, settings: S.settings, celebrations: S.celebrations, docs };
      download(`cantoral-respaldo-${todayKey()}.json`, JSON.stringify(data, null, 1)); toast('Respaldo descargado');
    };
    $('#bSeed').onclick = async () => {
      const existing = new Set(S.songs.map((s) => M.normalize(s.title)));
      const missing = window.SEED_SONGS.filter((d) => !existing.has(M.normalize(d.title)));
      for (const d of missing) await saveSong(newSong({ ...d, id: 'seed-' + fileName(d.title) }));
      toast(missing.length ? `${missing.length} canto(s) restaurados` : 'La biblioteca inicial ya está completa');
    };
    $('#bWipe').onclick = async () => {
      if (!confirm('Se borrarán TODAS las canciones, repertorios y ajustes de este dispositivo. Esta acción no se puede deshacer. ¿Descargó un respaldo?')) return;
      if (!confirm('Confirme de nuevo: ¿borrar todo definitivamente?')) return;
      await DB.clear('songs'); await DB.clear('setlists'); await DB.clear('kv'); location.hash = '#/inicio'; location.reload();
    };
    Sync.setStatus(Sync.status);
    const ss2 = $('#syncState2'); const mirror = () => { const a = $('#syncState'); if (a && ss2) ss2.textContent = a.textContent; }; mirror();
    const mi = setInterval(mirror, 1000); S.cleanup.push(() => clearInterval(mi));
    $('#sLogout').onclick = logout;
    // Cambios hechos en este dispositivo que no se han publicado: se pueden descartar
    const drawPend = () => {
      const box = $('#sPend'); if (!box) return;
      const n = Cloud.enabled() ? Object.keys(Sync.outbox || {}).length : 0;
      if (box.dataset.n === String(n)) return; box.dataset.n = n;
      box.innerHTML = n ? `<div class="warn" style="margin-top:12px"><b>${n === 1 ? 'Hay 1 cambio' : 'Hay ' + n + ' cambios'} sin publicar en este dispositivo.</b><br><button class="btn small" id="sDiscard" style="margin-top:8px">Descartar los cambios de este dispositivo…</button></div>` : '';
      if (n) $('#sDiscard').onclick = discardModal;
    };
    drawPend(); const pi = setInterval(drawPend, 1000); S.cleanup.push(() => clearInterval(pi));
    if ($('#sPull')) $('#sPull').onclick = () => Sync.pull();
    if ($('#sInstall')) $('#sInstall').onclick = installApp;
    if ($('#sKeyOk')) $('#sKeyOk').onclick = async () => {
      const k = $('#sKey').value.trim();
      try {
        const ok = await Cloud.checkKey(k);
        if (ok !== true) {
          const why = typeof ok === 'string' ? ok : (gh ? 'Token no válido o sin permiso de escritura en el repositorio.' : 'Clave incorrecta.');
          modal(`<h2>${gh ? 'El token no sirve todavía' : 'Clave incorrecta'}</h2><p>${esc(why)}</p>${gh ? '<p class="small muted">Puede crear un token nuevo en github.com → foto → Settings → Developer settings → Personal access tokens → Fine-grained tokens.</p>' : ''}<div class="row" style="justify-content:flex-end"><button class="btn primary" data-close>Entendido</button></div>`);
          return;
        }
        Sync.editKey = k; await DB.setKV('editKey', k); toast((gh ? 'Token' : 'Clave') + ' correcto: sus cambios se publicarán'); Sync.flush();
      } catch (e) { toast('No se pudo comprobar: ' + e.message); }
    };
    if ($('#sPub')) $('#sPub').onclick = async () => {
      if (!Sync.editKey) return toast(gh ? 'Primero guarde el token de GitHub' : 'Primero guarde la clave de edición');
      toast('Publicando…'); const ok = await Sync.publishAll(); toast(ok ? 'Biblioteca publicada en la nube' : 'No se pudo publicar: revise la conexión y la clave');
    };
    if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then((e) => { $('#storageInfo').textContent = `Espacio usado: ${(e.usage / 1048576).toFixed(1)} MB de ${(e.quota / 1048576).toFixed(0)} MB disponibles.`; });
  };

  /** Muestra qué cambios se van a descartar y pide confirmación. */
  async function discardModal() {
    if (!navigator.onLine) return toast('Necesita internet para volver a traer lo publicado');
    toast('Comparando con lo publicado…');
    let info; try { info = await Sync.pendingInfo(); } catch (e) { return toast('No se descartó nada: ' + (e.message || 'sin conexión')); }
    if (!info.length) return toast('No hay cambios sin publicar');
    const li = (x) => `<li>${esc(x.kindName)}${x.name ? ` <b>«${esc(x.name)}»</b>` : ''}</li>`;
    const back = info.filter((x) => !x.lost), lost = info.filter((x) => x.lost);
    modal(`<h2>Descartar los cambios de este dispositivo</h2>
      ${back.length ? `<p>Volverán a quedar como están publicados:</p><ul>${back.map(li).join('')}</ul>` : ''}
      ${lost.length ? `<p class="warn"><b>Se borrarán, porque nunca se publicaron y solo existen aquí:</b></p><ul>${lost.map(li).join('')}</ul>` : ''}
      <p class="small muted">Lo publicado y los demás dispositivos no cambian. Esto no se puede deshacer.</p>
      <div class="row" style="justify-content:flex-end"><button class="btn" data-close>Cancelar</button><button class="btn danger" id="dcOk">Descartar</button></div>`, (box, close) => {
      $('#dcOk', box).onclick = async (e) => {
        e.target.disabled = true;
        try { await Sync.discard(info); close(); toast('Listo: este dispositivo quedó como lo publicado'); } catch (err) { e.target.disabled = false; toast('No se pudo: ' + err.message); }
      };
    });
  }

  /* ================= Tema y arranque ================= */
  function applyTheme() {
    document.documentElement.dataset.theme = S.settings.theme;
    const day = getDay(todayKey());
    document.documentElement.style.setProperty('--accent', COLOR_VAR[day.color]);
    document.querySelector('meta[name=theme-color]').content = S.settings.theme === 'dark' ? '#14121a' : '#f6f4ef';
    $('#sideToday').innerHTML = `<div class="muted" style="font-size:.7rem;text-transform:uppercase;letter-spacing:1px">Hoy</div><div><span class="dot" style="background:${COLOR_VAR[day.color]}"></span><b>${esc(day.celebration)}</b></div><div class="muted">${esc(day.seasonName)} · Ciclo ${day.cycle}</div>`;
  }

  function setRoleClasses() {
    document.body.classList.toggle('logged-out', !S.user);
    document.body.classList.toggle('role-coro', !!S.user && !isEditor());
    document.body.classList.toggle('role-editor', isEditor());
    const u = $('#sideUser');
    if (u) u.innerHTML = S.user ? `<div class="row" style="gap:6px"><span class="avatar">${esc(S.user[0].toUpperCase())}</span><div style="flex:1;min-width:0"><b>${esc(S.user)}</b><div class="muted" style="font-size:.72rem">${isEditor() ? 'Editor' : 'Solo lectura'}</div></div><button class="btn small" id="logoutBtn" title="Cerrar sesión">Salir</button></div><div class="sync-state" id="syncState"></div>` : '';
    const lb = $('#logoutBtn'); if (lb) lb.onclick = logout;
    Sync.setStatus(Sync.status);
  }
  function renderLogin() {
    setRoleClasses();
    view().innerHTML = `<div class="login">
      <img src="icon.svg" alt="" width="96" height="96">
      <h1>Cantoral Litúrgico</h1>
      <p class="muted">Escriba su usuario para entrar</p>
      <form id="loginForm"><input type="text" id="loginUser" placeholder="Usuario" autocomplete="username" autocapitalize="none" spellcheck="false" required>
      <button class="btn primary" type="submit">Entrar</button></form>
      <p class="small muted" id="loginMsg"></p></div>`;
    $('#loginUser').focus();
    $('#loginForm').onsubmit = async (e) => {
      e.preventDefault();
      const u = $('#loginUser').value.trim().toLowerCase();
      if (!EDITORS.includes(u) && u !== VIEWER) { $('#loginMsg').textContent = 'Usuario no válido.'; return; }
      S.user = u; await DB.setKV('user', u);
      setRoleClasses();
      if (location.hash && location.hash !== '#/inicio') location.hash = '#/inicio'; else route();
      startSync();
    };
  }
  async function logout() {
    S.user = null; await DB.setKV('user', null);
    location.hash = '#/inicio'; route();
  }
  let syncStarted = false;
  function startSync() { if (syncStarted) return; syncStarted = true; Sync.init(); }
  function installApp() {
    if (!S.installEvt) return toast('Use el menú del navegador para instalar (vea Ajustes)');
    S.installEvt.prompt(); S.installEvt.userChoice.finally(() => { S.installEvt = null; $('#installBtn').hidden = true; });
  }

  async function init() {
    // Si falta alguna pieza (un archivo no se descargó bien), la app se repara sola.
    const missing = [['Music', 'music.js'], ['LitCal', 'calendar.js'], ['DB', 'db.js'], ['Cloud', 'sync.js'], ['Docx', 'docx.js'], ['TalCual', 'paste.js'], ['SEED_SONGS', 'seed.js']].filter(([g]) => !window[g]).map(([, f]) => f);
    if (missing.length) {
      const reason = 'Archivos que no cargaron: ' + missing.join(', ');
      if (window.cantoralRepair) { window.cantoralRepair(reason); return; }
      // Página antigua sin el reparador: borrar la copia guardada de la app y recargar una vez (los datos no se borran).
      const tries = Number(sessionStorage.getItem('cantoral-repair') || 0);
      if (tries < 1 && navigator.onLine) { // sin internet no se borra la copia guardada: es lo único que permite abrir la app
        sessionStorage.setItem('cantoral-repair', '1');
        try {
          if (navigator.serviceWorker) await Promise.all((await navigator.serviceWorker.getRegistrations()).map((r) => r.unregister()));
          if (window.caches) await Promise.all((await caches.keys()).map((k) => caches.delete(k)));
        } catch (e) { /* */ }
        location.reload(); return;
      }
      view().innerHTML = `<div class="empty-state"><h2>La aplicación no terminó de cargar</h2><p>${esc(reason)}</p><p>Revise su conexión a internet, cierre la app y vuelva a abrirla. Sus datos no se borran.</p></div>`;
      return;
    }
    try { await load(); sessionStorage.removeItem('cantoral-repair'); } catch (e) {
      view().innerHTML = `<div class="empty-state"><h2>No se pudo abrir la base de datos</h2><p>${esc(e.message || e)}</p><p>Use un navegador actualizado (Chrome, Edge, Firefox o Safari) y no esté en modo privado restrictivo.</p></div>`;
      return;
    }
    // La letra de los cantos se carga antes de dibujar: las medidas (achicar para que quepa, imprimir) dependen de ella.
    if (document.fonts && document.fonts.load) await Promise.race([Promise.all(['16px', '700 16px'].map((f) => document.fonts.load(f + " 'Cantoral Mono'"))).catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);
    S.user = await DB.getKV('user', null);
    if (S.user && !EDITORS.includes(S.user) && S.user !== VIEWER) S.user = null;
    applyTheme();
    setRoleClasses();
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); S.installEvt = e; $('#installBtn').hidden = false; });
    window.addEventListener('appinstalled', () => { S.installEvt = null; $('#installBtn').hidden = true; toast('Cantoral instalado'); });
    $('#installBtn').onclick = (e) => { e.preventDefault(); installApp(); };
    $('#themeBtn').onclick = () => { S.settings.theme = S.settings.theme === 'dark' ? 'light' : 'dark'; saveSettings(); applyTheme(); };
    $('#menuBtn').onclick = () => { $('#sidebar').classList.add('open'); $('#scrim').classList.add('show'); };
    $('#scrim').onclick = () => { $('#sidebar').classList.remove('open'); $('#scrim').classList.remove('show'); };
    const gs = $('#globalSearch');
    gs.onkeydown = (e) => { if (e.key === 'Enter') { location.hash = '#/biblioteca?q=' + encodeURIComponent(gs.value); gs.value = ''; } };
    gs.oninput = () => { if (location.hash.startsWith('#/biblioteca')) { const q = $('#q'); if (q) { q.value = gs.value; q.dispatchEvent(new Event('input')); } } };
    window.addEventListener('hashchange', () => route());
    document.addEventListener('keydown', (e) => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); gs.focus(); } });
    route();
    if (S.user) startSync();
    // Aviso visible cuando no hay internet: se muestra lo que ya está guardado en este dispositivo.
    const net = () => { const b = $('#netBadge'); if (b) b.hidden = navigator.onLine; };
    window.addEventListener('online', net); window.addEventListener('offline', net); net();
    // Lecturas de los próximos 30 días, guardadas para verlas sin internet.
    setTimeout(() => prefetchLect().catch(() => {}), 4000);
    window.addEventListener('online', () => prefetchLect().catch(() => {}));
    if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  window.CantoralApp = { S, search, recommend, renderLyrics, parseImportedText, Sync };
  init();
})();