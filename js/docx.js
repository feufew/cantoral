/*
 * docx.js — Lector mínimo de documentos de Word (.docx) para mostrarlos dentro de la app.
 * Sin librerías: descomprime el .docx (que es un ZIP) con DecompressionStream y convierte
 * word/document.xml a HTML seguro (todo el texto se escapa).
 * Conserva: párrafos, títulos, negrita, cursiva, subrayado, tachado, colores, alineación,
 * tabulaciones y espacios (útil para acordes sobre la letra), saltos de línea, viñetas y tablas.
 * No muestra imágenes, encabezados ni pies de página: para eso está el botón «Descargar».
 */
(function (root) {
  'use strict';
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- ZIP ---------- */
  async function inflateRaw(bytes) {
    if (typeof DecompressionStream === 'undefined') throw new Error('Este navegador no puede abrir documentos de Word. Actualícelo o use «Descargar».');
    const ds = new DecompressionStream('deflate-raw');
    const out = new Response(new Blob([bytes]).stream().pipeThrough(ds));
    return new Uint8Array(await out.arrayBuffer());
  }
  /** Devuelve { nombre: () => Promise<Uint8Array> } con las entradas del ZIP. */
  function readZip(buf) {
    const u8 = new Uint8Array(buf); const dv = new DataView(buf);
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('El archivo no es un documento .docx válido');
    const count = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
    const td = new TextDecoder(); const files = {};
    for (let n = 0; n < count; n++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
      const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
      const local = dv.getUint32(p + 42, true);
      const name = td.decode(u8.subarray(p + 46, p + 46 + nlen));
      files[name] = async () => {
        const start = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
        const data = u8.subarray(start, start + csize);
        if (method === 0) return data;
        if (method === 8) return inflateRaw(data);
        throw new Error('Compresión no soportada');
      };
      p += 46 + nlen + xlen + clen;
    }
    return files;
  }
  const isZip = (buf) => buf && buf.byteLength > 4 && new DataView(buf).getUint32(0, true) === 0x04034b50;

  /* ---------- XML → HTML ---------- */
  const kids = (el, name) => [...el.childNodes].filter((n) => n.nodeType === 1 && (!name || n.localName === name));
  const kid = (el, name) => kids(el, name)[0] || null;
  const val = (el) => (el ? el.getAttributeNS(W, 'val') || el.getAttribute('w:val') : null);
  const on = (el) => !!el && !['0', 'false', 'none'].includes(String(val(el)).toLowerCase());

  function styleMap(xml) {
    const map = {};
    if (!xml) return map;
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    [...doc.getElementsByTagNameNS(W, 'style')].forEach((s) => {
      const id = s.getAttributeNS(W, 'styleId') || s.getAttribute('w:styleId');
      const nm = kid(s, 'name');
      if (id) map[id] = (val(nm) || id).toLowerCase();
    });
    return map;
  }
  function headingLevel(styleId, styles) {
    if (!styleId) return 0;
    const name = styles[styleId] || styleId.toLowerCase();
    if (/^(title|t[ií]tulo)$/.test(name)) return 1;
    const m = name.match(/^(?:heading|t[ií]tulo|encabezado)\s*(\d)/) || styleId.match(/^(?:Heading|Ttulo|Titulo|Título)(\d)$/);
    return m ? Math.min(6, Math.max(1, Number(m[1]))) : 0;
  }

  function runHtml(r) {
    const pr = kid(r, 'rPr');
    let text = '';
    for (const c of kids(r)) {
      switch (c.localName) {
        case 't': text += esc(c.textContent); break;
        case 'tab': text += '\t'; break;
        case 'br': case 'cr': text += '\n'; break;
        case 'noBreakHyphen': text += '-'; break;
        case 'softHyphen': break;
        case 'sym': text += '·'; break;
        default: break;
      }
    }
    if (!text) return '';
    const st = [];
    let open = '', close = '';
    if (pr) {
      if (on(kid(pr, 'b'))) { open += '<b>'; close = '</b>' + close; }
      if (on(kid(pr, 'i'))) { open += '<i>'; close = '</i>' + close; }
      if (on(kid(pr, 'u'))) { open += '<u>'; close = '</u>' + close; }
      if (on(kid(pr, 'strike')) || on(kid(pr, 'dstrike'))) { open += '<s>'; close = '</s>' + close; }
      const va = val(kid(pr, 'vertAlign'));
      if (va === 'superscript') { open += '<sup>'; close = '</sup>' + close; }
      if (va === 'subscript') { open += '<sub>'; close = '</sub>' + close; }
      const color = val(kid(pr, 'color'));
      if (color && /^[0-9a-f]{6}$/i.test(color)) st.push('color:#' + color);
      const hl = val(kid(pr, 'highlight'));
      const HL = { yellow: '#fff59d', green: '#c5e1a5', cyan: '#b2ebf2', magenta: '#f8bbd0', blue: '#bbdefb', red: '#ffcdd2', lightGray: '#e0e0e0', darkGray: '#bdbdbd' };
      if (hl && HL[hl]) st.push('background:' + HL[hl]);
      const fonts = kid(pr, 'rFonts');
      const font = fonts ? (fonts.getAttributeNS(W, 'ascii') || fonts.getAttribute('w:ascii') || '') : '';
      if (/courier|consolas|mono|lucida console/i.test(font)) st.push('font-family:var(--font-mono, monospace)');
      const sz = Number(val(kid(pr, 'sz')));
      if (sz && sz !== 22 && sz !== 24) st.push(`font-size:${Math.min(3, Math.max(0.6, sz / 24)).toFixed(2)}em`);
    }
    return (st.length ? `<span style="${st.join(';')}">` : '') + open + text + close + (st.length ? '</span>' : '');
  }

  function inlineHtml(el) {
    let h = '';
    for (const c of kids(el)) {
      if (c.localName === 'r') h += runHtml(c);
      else if (['hyperlink', 'ins', 'smartTag', 'fldSimple', 'customXml'].includes(c.localName)) h += inlineHtml(c);
      else if (c.localName === 'sdt') { const ct = kid(c, 'sdtContent'); if (ct) h += inlineHtml(ct); }
    }
    return h;
  }

  function paraHtml(p, styles) {
    const pr = kid(p, 'pPr');
    const styleId = pr ? val(kid(pr, 'pStyle')) : null;
    const jc = pr ? val(kid(pr, 'jc')) : null;
    const list = pr && (kid(pr, 'numPr') || (/^List/i.test(styleId || '') && /bullet|number|vi[ñn]eta/i.test(styleId + ' ' + (styles[styleId] || ''))) ? (kid(pr, 'numPr') || p) : null);
    const level = headingLevel(styleId, styles);
    const align = { center: 'center', right: 'right', end: 'right', both: 'justify', distribute: 'justify' }[jc];
    const body = inlineHtml(p);
    const style = align ? ` style="text-align:${align}"` : '';
    if (level) return `<h${level}${style}>${body || '&nbsp;'}</h${level}>`;
    if (list) {
      const ilvl = Number(val(kid(list, 'ilvl'))) || 0;
      const ml = `margin-left:${1.2 + ilvl * 1.2}em`;
      return `<p class="li" style="${align ? `${ml};text-align:${align}` : ml}">• ${body}</p>`;
    }
    return body ? `<p${style}>${body}</p>` : '<p class="empty"></p>';
  }

  function blockHtml(el, styles) {
    let h = '';
    for (const c of kids(el)) {
      if (c.localName === 'p') h += paraHtml(c, styles);
      else if (c.localName === 'tbl') {
        h += '<table>' + kids(c, 'tr').map((tr) => '<tr>' + kids(tr, 'tc').map((tc) => {
          const tcPr = kid(tc, 'tcPr'); const span = tcPr ? Number(val(kid(tcPr, 'gridSpan'))) || 1 : 1;
          return `<td${span > 1 ? ` colspan="${span}"` : ''}>${blockHtml(tc, styles)}</td>`;
        }).join('') + '</tr>').join('') + '</table>';
      } else if (c.localName === 'sdt') { const ct = kid(c, 'sdtContent'); if (ct) h += blockHtml(ct, styles); }
      else if (c.localName === 'customXml') h += blockHtml(c, styles);
    }
    return h;
  }

  async function openDoc(buf) {
    if (!isZip(buf)) throw new Error('El archivo no es un documento .docx. Si es un .doc antiguo, ábralo en Word y guárdelo como .docx.');
    const zip = readZip(buf);
    if (!zip['word/document.xml']) throw new Error('El archivo no es un documento de Word (.docx)');
    const td = new TextDecoder();
    const xml = td.decode(await zip['word/document.xml']());
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('No se pudo leer el contenido del documento');
    return { zip, td, doc, body: doc.getElementsByTagNameNS(W, 'body')[0] };
  }

  /* ---------- Solo texto (para convertir un documento en canto) ---------- */
  function textOf(el) {
    let s = '';
    for (const c of kids(el)) {
      if (c.localName === 'r') {
        for (const x of kids(c)) {
          if (x.localName === 't') s += x.textContent;
          else if (x.localName === 'tab') s += '\t';
          else if (x.localName === 'br' || x.localName === 'cr') s += '\n';
          else if (x.localName === 'noBreakHyphen') s += '-';
        }
      } else if (['hyperlink', 'ins', 'smartTag', 'fldSimple', 'customXml'].includes(c.localName)) s += textOf(c);
      else if (c.localName === 'sdt') { const ct = kid(c, 'sdtContent'); if (ct) s += textOf(ct); }
    }
    return s;
  }
  function blockText(el, out, styles) {
    for (const c of kids(el)) {
      if (c.localName === 'p') {
        const pr = kid(c, 'pPr');
        const runs = c.getElementsByTagNameNS(W, 'r'); let txt = 0, bold = 0;
        for (const r of runs) { if (!r.getElementsByTagNameNS(W, 't').length || !r.textContent.trim()) continue; txt++; const rp = kid(r, 'rPr'); if (rp && on(kid(rp, 'b'))) bold++; }
        out.push({ t: textOf(c), b: txt > 0 && bold === txt, h: headingLevel(pr ? val(kid(pr, 'pStyle')) : null, styles), li: !!(pr && kid(pr, 'numPr')) || /^List/i.test((pr && val(kid(pr, 'pStyle'))) || '') });
      } else if (c.localName === 'tbl') kids(c, 'tr').forEach((tr) => kids(tr, 'tc').forEach((tc) => blockText(tc, out, styles)));
      else if (c.localName === 'sdt') { const ct = kid(c, 'sdtContent'); if (ct) blockText(ct, out, styles); }
      else if (c.localName === 'customXml') blockText(c, out, styles);
    }
  }
  /** Párrafos del documento: {t: texto, h: nivel de título (0 = normal), li: es viñeta}. */
  async function toBlocks(buf) {
    const { zip, td, body } = await openDoc(buf);
    const styles = styleMap(zip['word/styles.xml'] ? td.decode(await zip['word/styles.xml']()) : '');
    const out = [];
    if (body) blockText(body, out, styles);
    return out;
  }
  /** Texto del documento, una línea por párrafo, conservando espacios (acordes sobre la letra). */
  async function toText(buf) {
    return (await toBlocks(buf)).map((b) => b.t).join('\n');
  }

  /** Convierte un .docx (ArrayBuffer) en HTML. */
  async function toHtml(buf) {
    const { zip, td, doc, body } = await openDoc(buf);
    const styles = styleMap(zip['word/styles.xml'] ? td.decode(await zip['word/styles.xml']()) : '');
    const html = body ? blockHtml(body, styles) : '';
    const hasImages = doc.getElementsByTagNameNS('http://schemas.openxmlformats.org/drawingml/2006/main', 'blip').length > 0;
    return { html, hasImages };
  }

  root.Docx = { toHtml, toText, toBlocks, isZip, readZip };
})(self);
