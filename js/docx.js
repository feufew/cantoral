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

  /* ---------- Diseño fiel a Word: hoja, sangrías, tabulaciones, numeración y letra ---------- */
  const att = (el, n) => { if (!el) return null; const v = el.getAttributeNS(W, n) || el.getAttribute('w:' + n); return v === '' ? null : v; };
  const tw = (v) => (v == null ? null : Number(v) / 20); // twips → puntos
  function readInd(pr) {
    const i = pr && kid(pr, 'ind'); const o = {}; if (!i) return o;
    const l = att(i, 'left') || att(i, 'start'); if (l != null) o.left = tw(l);
    const r = att(i, 'right') || att(i, 'end'); if (r != null) o.right = tw(r);
    const f = att(i, 'firstLine'); if (f != null) o.first = tw(f);
    const h = att(i, 'hanging'); if (h != null) o.first = -tw(h);
    return o;
  }
  const readTabs = (pr) => { const t = pr && kid(pr, 'tabs'); return t ? kids(t, 'tab').map((x) => ({ v: att(x, 'val'), pos: tw(att(x, 'pos')) || 0 })) : []; };
  const mergeTabs = (a, b) => { let o = a.slice(); (b || []).forEach((t) => { o = o.filter((x) => Math.abs(x.pos - t.pos) > 0.05); if (t.v !== 'clear') o.push(t); }); return o; };
  function readSpacing(pr) {
    const s = pr && kid(pr, 'spacing'); const o = {}; if (!s) return o;
    const b = att(s, 'before'), a = att(s, 'after'), l = att(s, 'line');
    if (b != null) o.before = tw(b); if (a != null) o.after = tw(a);
    if (l != null) o.line = { v: Number(l), rule: att(s, 'lineRule') || 'auto' };
    return o;
  }
  function readRun(rpr) {
    const o = {}; if (!rpr) return o;
    const f = kid(rpr, 'rFonts');
    if (f) { const a = att(f, 'ascii') || att(f, 'hAnsi'); const th = att(f, 'asciiTheme') || att(f, 'hAnsiTheme'); if (a) o.font = a; else if (th) o.font = '@' + th; }
    const sz = val(kid(rpr, 'sz')); if (sz) o.sz = Number(sz) / 2;
    ['b', 'i', 'caps', 'strike', 'dstrike'].forEach((k) => { const e = kid(rpr, k); if (e) o[k] = on(e); });
    const u = kid(rpr, 'u'); if (u) o.u = on(u);
    const sp = val(kid(rpr, 'spacing')); if (sp) o.spacing = Number(sp) / 20;
    const c = val(kid(rpr, 'color')); if (c && /^[0-9a-f]{6}$/i.test(c)) o.color = c;
    const hl = val(kid(rpr, 'highlight')); if (hl) o.hl = hl;
    const va = val(kid(rpr, 'vertAlign')); if (va) o.va = va;
    const rs = val(kid(rpr, 'rStyle')); if (rs) o.rStyle = rs;
    return o;
  }
  async function layoutCtx(zip, td) {
    const rd = async (n) => (zip[n] ? td.decode(await zip[n]()) : '');
    const P = (x) => (x ? new DOMParser().parseFromString(x, 'application/xml') : null);
    const sd = P(await rd('word/styles.xml')), nd = P(await rd('word/numbering.xml')), se = P(await rd('word/settings.xml')), th = P(await rd('word/theme/theme1.xml'));
    const ctx = { styles: {}, defPara: null, def: { run: {}, ind: {}, sp: {} }, abs: {}, nums: {}, counters: {}, defTab: 36, theme: { minor: 'Calibri', major: 'Calibri Light' } };
    if (th) {
      const A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
      const lat = (e) => { const l = e && e.getElementsByTagNameNS(A, 'latin')[0]; return l && l.getAttribute('typeface'); };
      ctx.theme.minor = lat(th.getElementsByTagNameNS(A, 'minorFont')[0]) || ctx.theme.minor;
      ctx.theme.major = lat(th.getElementsByTagNameNS(A, 'majorFont')[0]) || ctx.theme.major;
    }
    if (se) { const dt = se.getElementsByTagNameNS(W, 'defaultTabStop')[0]; if (dt) ctx.defTab = tw(val(dt)) || 36; }
    if (sd) {
      const dd = sd.getElementsByTagNameNS(W, 'docDefaults')[0];
      if (dd) { const pp = dd.getElementsByTagNameNS(W, 'pPr')[0]; ctx.def = { run: readRun(dd.getElementsByTagNameNS(W, 'rPr')[0]), ind: readInd(pp), sp: readSpacing(pp) }; }
      [...sd.getElementsByTagNameNS(W, 'style')].forEach((s) => {
        const id = att(s, 'styleId'); if (!id) return;
        const pp = kid(s, 'pPr');
        ctx.styles[id] = { basedOn: val(kid(s, 'basedOn')), ind: readInd(pp), tabs: readTabs(pp), sp: readSpacing(pp), run: readRun(kid(s, 'rPr')), numPr: pp && kid(pp, 'numPr') };
        if (att(s, 'type') === 'paragraph' && /^(1|true|on)$/.test(att(s, 'default') || '')) ctx.defPara = id;
      });
    }
    if (nd) {
      [...nd.getElementsByTagNameNS(W, 'abstractNum')].forEach((a) => {
        const lv = {};
        kids(a, 'lvl').forEach((l) => { lv[att(l, 'ilvl') || '0'] = { start: Number(val(kid(l, 'start')) || 1), fmt: val(kid(l, 'numFmt')) || 'decimal', text: val(kid(l, 'lvlText')) || '', suff: val(kid(l, 'suff')) || 'tab', ind: readInd(kid(l, 'pPr')), tabs: readTabs(kid(l, 'pPr')), run: readRun(kid(l, 'rPr')) }; });
        ctx.abs[att(a, 'abstractNumId')] = lv;
      });
      kids(nd.documentElement, 'num').forEach((n) => { ctx.nums[att(n, 'numId')] = val(kid(n, 'abstractNumId')); });
    }
    return ctx;
  }
  const chainOf = (ctx, id) => { const out = []; const seen = new Set(); while (id && ctx.styles[id] && !seen.has(id)) { seen.add(id); out.unshift(ctx.styles[id]); id = ctx.styles[id].basedOn; } return out; };
  function paraProps(ctx, p) {
    const pr = kid(p, 'pPr');
    const sid = (pr && val(kid(pr, 'pStyle'))) || ctx.defPara;
    let ind = { ...ctx.def.ind }, sp = { ...ctx.def.sp }, run = { ...ctx.def.run }, tabs = [], numPr = null;
    chainOf(ctx, sid).forEach((s) => { ind = { ...ind, ...s.ind }; sp = { ...sp, ...s.sp }; run = { ...run, ...s.run }; tabs = mergeTabs(tabs, s.tabs); if (s.numPr) numPr = s.numPr; });
    if (pr && kid(pr, 'numPr')) numPr = kid(pr, 'numPr');
    let lvl = null;
    if (numPr) {
      const id = val(kid(numPr, 'numId')), il = val(kid(numPr, 'ilvl')) || '0';
      const abs = ctx.abs[ctx.nums[id]];
      if (id && id !== '0' && abs && abs[il]) { lvl = { ...abs[il], numId: id, ilvl: Number(il), abs }; ind = { ...ind, ...lvl.ind }; tabs = mergeTabs(tabs, lvl.tabs); }
    }
    if (pr) { ind = { ...ind, ...readInd(pr) }; sp = { ...sp, ...readSpacing(pr) }; tabs = mergeTabs(tabs, readTabs(pr)); }
    return { sid, ind, sp, run, tabs, lvl, mark: { ...run, ...readRun(pr && kid(pr, 'rPr')) } };
  }
  function roman(n) { const r = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']]; let s = ''; for (const [v, t] of r) while (n >= v) { s += t; n -= v; } return s; }
  function fmtNum(n, f) {
    if (/^lowerLetter/.test(f)) return String.fromCharCode(97 + ((n - 1) % 26));
    if (/^upperLetter/.test(f)) return String.fromCharCode(65 + ((n - 1) % 26));
    if (f === 'lowerRoman') return roman(n);
    if (f === 'upperRoman') return roman(n).toUpperCase();
    if (f === 'decimalZero') return (n < 10 ? '0' : '') + n;
    return String(n);
  }
  function numText(ctx, lvl) {
    const c = ctx.counters[lvl.numId] || (ctx.counters[lvl.numId] = []);
    c[lvl.ilvl] = c[lvl.ilvl] == null ? lvl.start : c[lvl.ilvl] + 1;
    c.length = lvl.ilvl + 1;
    if (lvl.fmt === 'none') return '';
    if (lvl.fmt === 'bullet') return /^[\x20-\x7e\u00a0-\u024f\u2010-\u2027]$/.test(lvl.text) && lvl.text !== 'o' && lvl.text !== '§' ? lvl.text : '•';
    return lvl.text.replace(/%(\d)/g, (m, d) => { const i = Number(d) - 1; const l = lvl.abs[String(i)] || {}; return fmtNum(c[i] != null ? c[i] : (l.start || 1), l.fmt || 'decimal'); });
  }
  const FONT_ALT = { aptos: '"Aptos Display", Calibri, Carlito', calibri: 'Carlito', cambria: 'Caladea', arial: 'Arimo, "Liberation Sans"', 'times new roman': 'Tinos, "Liberation Serif"', 'courier new': 'Cousine, "Liberation Mono"' };
  function cssFont(ctx, f) {
    const name = !f ? ctx.theme.minor : f[0] === '@' ? (/major/i.test(f) ? ctx.theme.major : ctx.theme.minor) : f;
    const n = String(name).replace(/["'\\<>;{}]/g, '');
    const gen = /courier|consolas|mono|lucida console/i.test(n) ? 'monospace' : /times|georgia|garamond|cambria|book|serif/i.test(n) && !/sans/i.test(n) ? 'serif' : 'sans-serif';
    return `"${n}"${FONT_ALT[n.toLowerCase()] ? ', ' + FONT_ALT[n.toLowerCase()] : ''}, ${gen}`;
  }
  const HLC = { yellow: '#fff59d', green: '#c5e1a5', cyan: '#b2ebf2', magenta: '#f8bbd0', blue: '#bbdefb', red: '#ffcdd2', lightGray: '#e0e0e0', darkGray: '#bdbdbd' };
  function spanFor(ctx, r, inner) {
    const st = [`font-family:${cssFont(ctx, r.font)}`, `font-size:${r.sz || 11}pt`];
    if (r.color) st.push('color:#' + r.color);
    if (r.hl && HLC[r.hl]) st.push('background:' + HLC[r.hl]);
    if (r.spacing) st.push(`letter-spacing:${r.spacing}pt`);
    if (r.caps) st.push('text-transform:uppercase');
    let open = '', close = '';
    const wrap = (t) => { open += `<${t}>`; close = `</${t}>` + close; };
    if (r.b) wrap('b'); if (r.i) wrap('i'); if (r.u) wrap('u'); if (r.strike || r.dstrike) wrap('s');
    if (r.va === 'superscript') wrap('sup'); if (r.va === 'subscript') wrap('sub');
    return `<span style='${st.join(';')}'>${open}${inner}${close}</span>`;
  }
  function runLayout(ctx, r, base) {
    let text = '';
    for (const c of kids(r)) {
      if (c.localName === 't') text += esc(c.textContent);
      else if (c.localName === 'tab' || c.localName === 'ptab') text += '<span class="wtab">\t</span>';
      else if (c.localName === 'br' || c.localName === 'cr') { if (!/^(column|page)$/.test(att(c, 'type') || '')) text += '\n'; }
      else if (c.localName === 'noBreakHyphen') text += '-';
      else if (c.localName === 'sym') text += '·';
    }
    if (!text) return '';
    const own = readRun(kid(r, 'rPr'));
    let props = { ...base };
    if (own.rStyle) chainOf(ctx, own.rStyle).forEach((s) => { props = { ...props, ...s.run }; });
    props = { ...props, ...own };
    return spanFor(ctx, props, text);
  }
  function inlineLayout(ctx, el, base) {
    let h = '';
    for (const c of kids(el)) {
      if (c.localName === 'r') h += runLayout(ctx, c, base);
      else if (['hyperlink', 'ins', 'smartTag', 'fldSimple', 'customXml'].includes(c.localName)) h += inlineLayout(ctx, c, base);
      else if (c.localName === 'sdt') { const ct = kid(c, 'sdtContent'); if (ct) h += inlineLayout(ctx, ct, base); }
    }
    return h;
  }
  function paraLayout(ctx, p, styles) {
    const pp = paraProps(ctx, p);
    const pr = kid(p, 'pPr');
    const level = headingLevel(pp.sid, styles);
    const jc = (pr && val(kid(pr, 'jc'))) || null;
    const align = { center: 'center', right: 'right', end: 'right', both: 'justify', distribute: 'justify' }[jc];
    let body = inlineLayout(ctx, p, pp.run);
    if (pp.lvl) {
      const t = numText(ctx, pp.lvl);
      if (t) body = spanFor(ctx, { ...pp.mark, ...pp.lvl.run }, esc(t)) + (pp.lvl.suff === 'tab' ? '<span class="wtab">\t</span>' : pp.lvl.suff === 'space' ? ' ' : '') + body;
    }
    const ind = pp.ind, sp = pp.sp;
    const size = pp.mark.sz || pp.run.sz || 11;
    const st = [`font-family:${cssFont(ctx, pp.run.font)}`, `font-size:${size}pt`,
      `margin:${sp.before || 0}pt ${Math.max(0, (ind.right || 0) - 1.5) + (ctx.padR || 0)}pt ${sp.after || 0}pt ${ind.left || 0}pt`, `text-indent:${ind.first || 0}pt`];
    if (sp.line) st.push(sp.line.rule === 'auto' ? `line-height:${(Math.max(0.5, sp.line.v / 240) * 1.15).toFixed(3)}` : `line-height:${sp.line.v / 20}pt`);
    if (align) st.push('text-align:' + align);
    const data = ` data-tabs="${pp.tabs.map((t) => t.pos).sort((a, b) => a - b).join(',')}"` + ((ind.first || 0) < 0 ? ` data-hang="${ind.left || 0}"` : '');
    const cls = [pp.lvl ? 'li' : '', body ? '' : 'empty'].filter(Boolean).join(' ');
    const tag = level ? 'h' + level : 'p';
    return `<${tag}${cls ? ` class="${cls}"` : ''} style='${st.join(';')}'${data}>${body}</${tag}>`;
  }
  function blockLayout(ctx, el, styles) {
    let h = '';
    for (const c of Array.isArray(el) ? el : kids(el)) {
      if (c.localName === 'p') h += paraLayout(ctx, c, styles);
      else if (c.localName === 'tbl') {
        h += '<table>' + kids(c, 'tr').map((tr) => '<tr>' + kids(tr, 'tc').map((tc) => {
          const tcPr = kid(tc, 'tcPr'); const span = tcPr ? Number(val(kid(tcPr, 'gridSpan'))) || 1 : 1;
          return `<td${span > 1 ? ` colspan="${span}"` : ''}>${blockLayout(ctx, tc, styles)}</td>`;
        }).join('') + '</tr>').join('') + '</table>';
      } else if (c.localName === 'sdt') { const ct = kid(c, 'sdtContent'); if (ct) h += blockLayout(ctx, ct, styles); }
      else if (c.localName === 'customXml') h += blockLayout(ctx, c, styles);
    }
    return h;
  }
  /** Ancho útil de la hoja (puntos) y de cada columna, según un «sectPr». */
  function secInfo(s) {
    const sz = s && kid(s, 'pgSz'), mg = s && kid(s, 'pgMar');
    const w = tw(att(sz, 'w')) || 612, l = tw(att(mg, 'left')), r = tw(att(mg, 'right'));
    const textPt = Math.max(144, w - (l == null ? 72 : l) - (r == null ? 72 : r));
    const cs = s && kid(s, 'cols'); let cols = [textPt];
    if (cs) {
      const list = kids(cs, 'col').map((c) => tw(att(c, 'w'))).filter((v) => v > 20);
      const n = Number(att(cs, 'num')) || 1; const sp = tw(att(cs, 'space')); const space = sp == null ? 36 : sp;
      if (list.length > 1) cols = list; else if (n > 1) cols = Array(n).fill(Math.max(72, (textPt - space * (n - 1)) / n));
    }
    return { textPt, cols };
  }
  /** Secciones del documento (cada una con su ancho y sus columnas). Un «sectPr» dentro de un párrafo cierra la sección. */
  function sectionsOf(body) {
    const out = []; let cur = [];
    for (const c of kids(body)) {
      if (c.localName === 'sectPr') continue;
      cur.push(c);
      const pr = c.localName === 'p' && kid(c, 'pPr'); const sp = pr && kid(pr, 'sectPr');
      if (sp) { out.push({ els: cur, info: secInfo(sp) }); cur = []; }
    }
    out.push({ els: cur, info: secInfo(kid(body, 'sectPr')) });
    return out.filter((s) => s.els.length);
  }
  const hasColBreak = (p) => [...p.getElementsByTagNameNS(W, 'br')].some((b) => att(b, 'type') === 'column');
  /** Documento por secciones: las columnas de Word se dibujan una debajo de otra, cada una con su ancho. */
  function bodyLayout(ctx, body, styles) {
    let h = ''; const secs = sectionsOf(body);
    const full = Math.max(144, ...secs.map((s) => s.info.textPt));
    for (const sec of secs) {
      const cols = sec.info.cols; const groups = [[]];
      if (cols.length > 1) sec.els.forEach((e) => { if (e.localName === 'p' && hasColBreak(e) && groups[groups.length - 1].length) groups.push([]); groups[groups.length - 1].push(e); });
      else groups[0] = sec.els;
      // Cada columna se dibuja debajo de la anterior, con el ancho que tiene en Word (margen derecho extra).
      groups.forEach((g, k) => { ctx.padR = Math.max(0, full - (cols.length > 1 ? cols[Math.min(k, cols.length - 1)] : sec.info.textPt)); h += blockLayout(ctx, g, styles); });
    }
    ctx.padR = 0;
    return h;
  }
  function pageOf(body) {
    const secs = body ? sectionsOf(body) : [];
    return { textPt: Math.max(144, ...secs.map((s) => s.info.textPt)) };
  }

  /** Convierte un .docx (ArrayBuffer) en HTML. Con {layout: true} lo dibuja como Word: hoja, sangrías, tabulaciones y letra. */
  async function toHtml(buf, opt) {
    const { zip, td, doc, body } = await openDoc(buf);
    const styles = styleMap(zip['word/styles.xml'] ? td.decode(await zip['word/styles.xml']()) : '');
    const hasImages = doc.getElementsByTagNameNS('http://schemas.openxmlformats.org/drawingml/2006/main', 'blip').length > 0;
    if (opt && opt.layout) {
      const ctx = await layoutCtx(zip, td);
      return { html: body ? bodyLayout(ctx, body, styles) : '', hasImages, page: { ...pageOf(body), defTab: ctx.defTab } };
    }
    const html = body ? blockHtml(body, styles) : '';
    return { html, hasImages };
  }

  root.Docx = { toHtml, toText, toBlocks, isZip, readZip };
})(self);
