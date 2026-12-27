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

  let ctx = null;
  /** Dónde empieza cada letra dentro de un trozo de texto del PDF (el PDF solo da el ancho del trozo completo). */
  function letterStops(it, styles) {
    if (!ctx) ctx = document.createElement('canvas').getContext('2d');
    const st = styles && styles[it.fontName]; ctx.font = '100px ' + ((st && st.fontFamily) || 'sans-serif');
    const cs = [...it.str]; const stops = [0]; let s = '';
    for (const ch of cs) { s += ch; stops.push(ctx.measureText(s).width); }
    const k = it.width / (stops[cs.length] || 1);
    return stops.map((v) => v * k);
  }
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
      const fh = median(items.map((it) => Math.abs(it.transform[3]) || it.height)) || 10; // tamaño de letra
      const rows = [];
      for (const it of items) {
        const y = it.transform[5];
        let row = rows.find((r) => Math.abs(r.y - y) < fh * 0.45);
        if (!row) { row = { y, items: [] }; rows.push(row); }
        row.items.push(it);
      }
      rows.sort((a, b) => b.y - a.y);
      // cada letra con su lugar en la hoja: así el acorde queda sobre la misma letra que en el PDF
      const lines = rows.map((r) => {
        const chars = []; let sp = false;
        r.items.sort((a, b) => a.transform[4] - b.transform[4]).forEach((it) => {
          const x0 = it.transform[4], pos = letterStops(it, tc.styles);
          [...it.str].forEach((ch, i) => {
            if (/\s/.test(ch)) { sp = true; return; }
            chars.push({ ch, x: x0 + pos[i], r: x0 + pos[i + 1], h: fh, sp: sp && chars.length > 0 }); sp = false;
          });
        });
        return { chars, top: -r.y - fh * 0.8, bottom: -r.y + fh * 0.2 };
      }).filter((L) => L.chars.length);
      out.push(...root.TalCual.alignRows(lines, { gaps: true, lh: fh }));
      out.push('');
    }
    return out.join('\n');
  }

  root.PdfText = { toText, isPdf };
})(self);
