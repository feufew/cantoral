/*
 * paste.js — «Tal cual»: convierte lo que se ve (Word, páginas web, documentos) en texto
 * con los acordes encima de la sílaba correcta.
 *
 * Al copiar de Word o de una página, la letra suele estar en una fuente de ancho variable
 * y los acordes se alinearon a ojo. El texto simple pierde esa alineación. Aquí se dibuja
 * el contenido (sin ejecutar nada de él), se mide dónde está cada letra y cada acorde y se
 * reconstruye el texto en ancho fijo con cada acorde sobre la misma letra que en el original.
 * También lee archivos .odt, .rtf, .html y de texto.
 */
(function (root) {
  'use strict';
  const M = root.Music;
  const median = (a) => { const s = a.filter((x) => x > 0).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
  const isChordText = (s) => !!s.trim() && M.isChordLine(s);

  /** Letras visibles (sin espacios) de un elemento, con su posición en pantalla. */
  function charsIn(el) {
    const doc = el.ownerDocument; const out = [];
    const tw = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const rg = doc.createRange(); let n;
    while ((n = tw.nextNode())) {
      const p = n.parentElement; if (p && p.closest('[hidden],script,style,head,title')) continue;
      for (let i = 0; i < n.data.length; i++) {
        const ch = n.data[i]; if (/\s/.test(ch)) continue;
        rg.setStart(n, i); rg.setEnd(n, i + 1);
        const rs = rg.getClientRects(); if (!rs.length) continue;
        const b = rs[0]; if (!b.width && !b.height) continue;
        out.push({ ch, x: b.left, r: b.right, top: b.top, bottom: b.bottom, h: b.height });
      }
    }
    return out;
  }
  /** Agrupa las letras en renglones según su altura en la página. */
  function groupRows(chars) {
    const lh = median(chars.map((c) => c.h)) || 16;
    const mid = (c) => (c.top + c.bottom) / 2;
    const sorted = chars.slice().sort((a, b) => mid(a) - mid(b) || a.x - b.x);
    const rows = [];
    for (const c of sorted) {
      let L = rows[rows.length - 1];
      if (!L || Math.abs(mid(c) - L.mid) > lh * 0.45) { L = { mid: mid(c), top: c.top, bottom: c.bottom, chars: [] }; rows.push(L); }
      L.chars.push(c); L.top = Math.min(L.top, c.top); L.bottom = Math.max(L.bottom, c.bottom);
    }
    rows.forEach((L) => L.chars.sort((a, b) => a.x - b.x));
    return { rows, lh };
  }
  /** Texto de un renglón; los espacios se calculan por la distancia entre letras. */
  function build(L, left0, unit) {
    let s = '', end = null; const idx = [];
    for (const c of L.chars) {
      if (end === null) s = ' '.repeat(Math.max(0, Math.round((c.x - left0) / unit)));
      else { const gap = c.x - end; if (gap > unit * 0.3) s += ' '.repeat(Math.max(1, Math.round(gap / unit))); }
      idx.push(s.length); s += c.ch; end = c.r;
    }
    return { s, idx };
  }
  /** Línea de acordes reconstruida: cada acorde sobre la letra que tenía debajo en el original. */
  function chordsOver(C, Ly, left0, unit) {
    const lyr = build(Ly, left0, unit); const cs = Ly.chars;
    const toks = [];
    C.chars.forEach((c, i) => {
      const prev = C.chars[i - 1];
      if (!prev || c.x - prev.r > unit * 0.3) toks.push({ x: c.x, text: c.ch }); else toks[toks.length - 1].text += c.ch;
    });
    let s = '';
    for (const t of toks) {
      let col;
      if (!cs.length || t.x < cs[0].x - unit * 0.5) col = Math.max(0, Math.round((t.x - left0) / unit));
      else {
        const i = cs.findIndex((c) => c.r > t.x + 0.5);
        if (i < 0) col = lyr.s.length + Math.max(0, Math.round((t.x - cs[cs.length - 1].r) / unit));
        else if (t.x >= cs[i].x - 0.5) col = lyr.idx[i];
        else { const base = i > 0 ? lyr.idx[i - 1] + 1 : 0; col = Math.max(base, Math.min(lyr.idx[i], base + Math.round((t.x - (i > 0 ? cs[i - 1].r : left0)) / unit))); }
      }
      if (s.length && col < s.length + 1) col = s.length + 1;
      s = s.padEnd(col, ' ') + t.text;
    }
    return s;
  }
  /** Renglones medidos → texto en ancho fijo con los acordes alineados. */
  function alignRows(rows, opt) {
    opt = opt || {};
    const all = rows.flatMap((L) => L.chars);
    if (!all.length) return rows.map(() => '');
    const left0 = Math.min(...all.map((c) => c.x));
    let unit = median(all.map((c) => c.r - c.x)) || 8;
    let plain = rows.map((L) => build(L, left0, unit).s);
    const lyricChars = rows.filter((L, i) => !isChordText(plain[i])).flatMap((L) => L.chars);
    if (lyricChars.length) { unit = median(lyricChars.map((c) => c.r - c.x)) || unit; plain = rows.map((L) => build(L, left0, unit).s); }
    const lh = opt.lh || median(all.map((c) => c.h)) || 16;
    const out = [];
    rows.forEach((L, i) => {
      if (opt.gaps && i > 0 && L.chars.length && rows[i - 1].chars.length && L.top - rows[i - 1].bottom > lh * 0.9) out.push('');
      const nx = rows[i + 1];
      if (isChordText(plain[i]) && nx && nx.chars.length && !isChordText(plain[i + 1]) && (!opt.gaps || nx.top - L.bottom < lh * 1.2)) out.push(chordsOver(L, nx, left0, unit));
      else out.push(plain[i]);
    });
    return out.map((l) => l.replace(/\s+$/, ''));
  }

  /** Párrafos ya dibujados en la página (un renglón por párrafo) → texto alineado. */
  function elementsText(els) {
    const rows = els.map((el) => {
      const ch = charsIn(el); if (!ch.length) return { chars: [], top: 0, bottom: 0 };
      const { rows: rs } = groupRows(ch);
      // si el párrafo se partió en dos renglones por falta de espacio, se une en uno
      const chars = []; let shift = 0;
      rs.forEach((L, k) => {
        if (k > 0) { const last = chars[chars.length - 1]; shift = last.r + (last.r - last.x) * 0.6 - L.chars[0].x; }
        L.chars.forEach((c) => chars.push({ ...c, x: c.x + shift, r: c.r + shift }));
      });
      return { chars, top: rs[0].top, bottom: rs[rs.length - 1].bottom };
    });
    return alignRows(rows, { gaps: false });
  }

  /** HTML (portapapeles o archivo .html) → texto tal cual se ve. Se dibuja aislado y sin ejecutar nada. */
  async function htmlText(html) {
    const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
    doc.querySelectorAll('script,noscript,img,picture,link,iframe,frame,object,embed,video,audio,canvas,svg,meta,base,form,input,button,select,textarea').forEach((e) => e.remove());
    doc.querySelectorAll('*').forEach((e) => { for (const a of [...e.attributes]) if (/^on/i.test(a.name) || /^(src|srcset|href|background|action|formaction|poster)$/i.test(a.name)) e.removeAttribute(a.name); });
    const noUrl = (t) => String(t).replace(/url\s*\([^)]*\)/gi, 'none').replace(/@import[^;]*;?/gi, '');
    doc.querySelectorAll('style').forEach((s) => { s.textContent = noUrl(s.textContent); });
    doc.querySelectorAll('[style]').forEach((e) => e.setAttribute('style', noUrl(e.getAttribute('style'))));
    const ifr = document.createElement('iframe');
    ifr.setAttribute('sandbox', 'allow-same-origin'); // sin scripts
    ifr.setAttribute('aria-hidden', 'true');
    ifr.style.cssText = 'position:fixed;left:-30000px;top:0;width:2400px;height:4000px;border:0;visibility:hidden';
    ifr.srcdoc = '<!DOCTYPE html><html><head><meta charset="utf-8">' + [...doc.querySelectorAll('style')].map((s) => s.outerHTML).join('') +
      '<style>html,body{margin:0;padding:10px;background:#fff;color:#000}</style></head><body>' + doc.body.innerHTML + '</body></html>';
    document.body.appendChild(ifr);
    try {
      await new Promise((r) => { ifr.onload = r; setTimeout(r, 2000); });
      const body = ifr.contentDocument && ifr.contentDocument.body; if (!body) return null;
      const chars = charsIn(body); if (!chars.length) return '';
      const { rows, lh } = groupRows(chars);
      return alignRows(rows, { gaps: true, lh }).join('\n').replace(/\n{3,}/g, '\n\n').replace(/^\n+|\n+$/g, '');
    } finally { ifr.remove(); }
  }

  /** Texto simple: tabulaciones a espacios y espacios raros a normales. */
  function cleanPlain(t) {
    return String(t || '').replace(/\r\n?/g, '\n').replace(/[   ]/g, ' ').replace(/[​﻿]/g, '')
      .split('\n').map((l) => { let o = ''; for (const ch of l) { if (ch === '\t') o += ' '.repeat(8 - (o.length % 8)); else o += ch; } return o.replace(/\s+$/, ''); }).join('\n');
  }

  /** Pegar «tal cual» en un cuadro de texto: si lo copiado tiene formato (Word, web), se alinea por lo que se veía. */
  function attach(ta, after) {
    if (!ta || ta._talCual) return; ta._talCual = true;
    ta.setAttribute('wrap', 'off');
    ta.addEventListener('paste', (e) => {
      const cd = e.clipboardData; if (!cd) return;
      const plain = cd.getData('text/plain'); const html = cd.getData('text/html');
      if (!plain && !html) return;
      e.preventDefault();
      const start = ta.selectionStart, end = ta.selectionEnd;
      const put = (txt) => { ta.focus(); ta.setRangeText(txt, start, end, 'end'); ta.dispatchEvent(new Event('input', { bubbles: true })); if (after) after(); };
      const p = cleanPlain(plain);
      if (html && p.split('\n').some(isChordText)) {
        htmlText(html).then((t) => put(t && t.split('\n').some(isChordText) ? t : p)).catch(() => put(p));
      } else put(p);
    });
  }

  /* ---------- Otros archivos ---------- */
  /** LibreOffice (.odt) → párrafos [{t, h, li}]. */
  async function odtBlocks(zip) {
    const xml = new TextDecoder().decode(await zip['content.xml']());
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const TX = 'urn:oasis:names:tc:opendocument:xmlns:text:1.0';
    const out = [];
    const textOf = (el) => { let s = ''; for (const c of el.childNodes) {
      if (c.nodeType === 3) s += c.data;
      else if (c.nodeType === 1) {
        if (c.localName === 's') s += ' '.repeat(Number(c.getAttributeNS(TX, 'c') || c.getAttribute('text:c')) || 1);
        else if (c.localName === 'tab') s += '\t';
        else if (c.localName === 'line-break') s += '\n';
        else if (c.localName !== 'note' && c.localName !== 'annotation') s += textOf(c);
      } } return s; };
    const walk = (el, inList) => { for (const c of el.children) {
      if (c.namespaceURI === TX && c.localName === 'p') out.push({ t: textOf(c), h: 0, li: inList });
      else if (c.namespaceURI === TX && c.localName === 'h') out.push({ t: textOf(c), h: Number(c.getAttributeNS(TX, 'outline-level') || c.getAttribute('text:outline-level')) || 1, li: false });
      else walk(c, inList || c.localName === 'list-item');
    } };
    walk(doc.documentElement, false);
    return out.map((b) => ({ ...b, t: cleanPlain(b.t) }));
  }
  /** RTF → texto simple. */
  function rtfText(src) {
    let out = '', i = 0, uc = 1; const stack = []; let skip = false;
    const SKIP = /^(fonttbl|colortbl|stylesheet|info|pict|header|footer|headerl|headerr|footerl|footerr|listtable|listoverridetable|rsidtbl|generator|xmlnstbl|themedata|colorschememapping|latentstyles|datastore|mmathPr|filetbl|revtbl|bkmkstart|bkmkend|object|field|fldinst)$/;
    while (i < src.length) {
      const ch = src[i];
      if (ch === '{') { stack.push(skip); i++; continue; }
      if (ch === '}') { skip = stack.pop() || false; i++; continue; }
      if (ch === '\\') {
        const nx = src[i + 1];
        if (nx === '\\' || nx === '{' || nx === '}') { if (!skip) out += nx; i += 2; continue; }
        if (nx === '*') { skip = true; i += 2; continue; }
        if (nx === "'") { if (!skip) { const code = parseInt(src.substr(i + 2, 2), 16); out += new TextDecoder('windows-1252').decode(new Uint8Array([code])); } i += 4; continue; }
        if (nx === '~') { if (!skip) out += ' '; i += 2; continue; }
        const m = /^\\([a-zA-Z]+)(-?\d+)? ?/.exec(src.slice(i, i + 40));
        if (!m) { i += 2; continue; }
        const w = m[1]; i += m[0].length;
        if (SKIP.test(w)) { skip = true; continue; }
        if (skip) continue;
        if (w === 'par' || w === 'line' || w === 'row') out += '\n';
        else if (w === 'tab') out += '\t';
        else if (w === 'uc') uc = Number(m[2]) || 1;
        else if (w === 'u') { let n = Number(m[2]); if (n < 0) n += 65536; out += String.fromCharCode(n); i += uc; }
        continue;
      }
      if (ch === '\r' || ch === '\n') { i++; continue; }
      if (!skip) out += ch;
      i++;
    }
    return cleanPlain(out);
  }
  /** Texto de un archivo de texto (UTF-8, o Windows-1252 si no es UTF-8). */
  function decodeText(buf) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { return new TextDecoder('windows-1252').decode(buf); }
  }

  root.TalCual = { attach, htmlText, elementsText, cleanPlain, odtBlocks, rtfText, decodeText };
})(self);
