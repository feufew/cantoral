/*
 * pdftext.js — Saca el texto de un PDF para convertirlo en canto.
 * Usa PDF.js (Mozilla, licencia Apache 2.0), que se descarga solo la primera vez que
 * Erwin importa un PDF (el coro nunca lo carga). Reconstruye cada renglón según la
 * posición del texto en la página, para que los acordes queden sobre la sílaba correcta.
 * Los PDF escaneados (fotos) no tienen texto: no se pueden leer.
 */
(function (root) {
  'use strict';
  const VER = '4.10.38';
  const BASE = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${VER}/build/`;
  let lib = null;

  async function load() {
    if (!lib) {
      try { lib = await import(BASE + 'pdf.min.mjs'); } catch (e) { throw new Error('Para leer un PDF se necesita conexión a internet. Conéctese e intente de nuevo.'); }
      lib.GlobalWorkerOptions.workerSrc = BASE + 'pdf.worker.min.mjs';
    }
    return lib;
  }
  const median = (a) => { const s = a.filter((x) => x > 0).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
  const isPdf = (buf) => buf && buf.byteLength > 4 && String.fromCharCode(...new Uint8Array(buf, 0, 4)) === '%PDF';

  /** Devuelve el texto del PDF, renglón por renglón, con espacios que respetan la posición de los acordes. */
  async function toText(buf) {
    const pdfjs = await load();
    let pdf;
    try { pdf = await pdfjs.getDocument({ data: new Uint8Array(buf.slice(0)) }).promise; } catch (e) { throw new Error(/password/i.test(e && e.name) ? 'El PDF tiene contraseña: no se puede leer.' : 'No se pudo abrir el PDF.'); }
    const out = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const tc = await page.getTextContent();
      const items = tc.items.filter((it) => typeof it.str === 'string' && it.str !== '');
      if (!items.length) continue;
      const cw = median(items.filter((it) => it.str.trim()).map((it) => it.width / it.str.length)) || 5; // ancho de una letra
      const fh = median(items.map((it) => Math.abs(it.transform[3]) || it.height)) || 10; // tamaño de letra
      const rows = [];
      for (const it of items) {
        const x = it.transform[4], y = it.transform[5];
        let row = rows.find((r) => Math.abs(r.y - y) < fh * 0.45);
        if (!row) { row = { y, items: [] }; rows.push(row); }
        row.items.push({ x, str: it.str });
      }
      rows.sort((a, b) => b.y - a.y);
      const minX = Math.min(...rows.flatMap((r) => r.items.map((i) => i.x)));
      let prevY = null;
      for (const r of rows) {
        if (prevY !== null && prevY - r.y > fh * 2) out.push(''); // separación grande = estrofa nueva
        r.items.sort((a, b) => a.x - b.x);
        let line = '';
        for (const i of r.items) {
          const col = Math.max(0, Math.round((i.x - minX) / cw));
          if (col > line.length) line = line.padEnd(col, ' ');
          else if (line && !/\s$/.test(line) && !/^\s/.test(i.str) && col > line.length - 1) line += ' ';
          line += i.str;
        }
        out.push(line.replace(/\s+$/, ''));
        prevY = r.y;
      }
      out.push('');
    }
    return out.join('\n');
  }

  root.PdfText = { toText, isPdf };
})(self);
