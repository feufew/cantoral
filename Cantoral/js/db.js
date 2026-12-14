/*
 * db.js — Persistencia con IndexedDB (base de datos del navegador; los datos
 * permanecen al cerrar la app y no dependen de ningún servidor).
 * Almacenes:
 *   songs     — canciones (clave id)
 *   setlists  — repertorios / listas de cantos (clave id)
 *   kv        — ajustes, celebraciones propias, metadatos (clave key)
 */
(function (root) {
  'use strict';
  const NAME = 'cantoral-liturgico';
  const VERSION = 1;
  let dbp = null;

  function open() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(NAME, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('songs')) {
          const s = db.createObjectStore('songs', { keyPath: 'id' });
          s.createIndex('title', 'title');
          s.createIndex('updatedAt', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('setlists')) db.createObjectStore('setlists', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv', { keyPath: 'key' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbp;
  }

  function tx(store, mode, fn) {
    return open().then((db) => new Promise((resolve, reject) => {
      const t = db.transaction(store, mode);
      const s = t.objectStore(store);
      let result;
      Promise.resolve(fn(s)).then((r) => { result = r; });
      t.oncomplete = () => resolve(result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    }));
  }
  const reqP = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

  const DB = {
    open,
    all: (store) => tx(store, 'readonly', (s) => reqP(s.getAll())),
    get: (store, id) => tx(store, 'readonly', (s) => reqP(s.get(id))),
    put: (store, obj) => tx(store, 'readwrite', (s) => { s.put(obj); return obj; }),
    bulkPut: (store, arr) => tx(store, 'readwrite', (s) => { arr.forEach((o) => s.put(o)); return arr.length; }),
    del: (store, id) => tx(store, 'readwrite', (s) => { s.delete(id); }),
    clear: (store) => tx(store, 'readwrite', (s) => { s.clear(); }),
    getKV: (k, def) => DB.get('kv', k).then((r) => (r ? r.value : def)),
    setKV: (k, value) => DB.put('kv', { key: k, value }),
    uid: () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)),
  };
  root.DB = DB;
})(self);
