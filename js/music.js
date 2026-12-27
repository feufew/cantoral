/*
 * music.js — Motor musical del Cantoral Litúrgico.
 * - Análisis de acordes (notación americana C D E… y latina Do Re Mi…)
 * - Transposición por semitonos con ortografía correcta (# / b según la tonalidad)
 * - Formato ChordPro ([G]Hoy venimos…) y conversión desde "acordes sobre la letra"
 * - Cálculo de digitaciones de guitarra para cualquier afinación
 * Funciona en el navegador (window.Music) y en Node (module.exports) para pruebas.
 */
(function (root) {
  'use strict';

  const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  const LATIN_SHARP = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];
  const LATIN_FLAT = ['Do', 'Reb', 'Re', 'Mib', 'Mi', 'Fa', 'Solb', 'Sol', 'Lab', 'La', 'Sib', 'Si'];
  const LETTER_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const LATIN_PC = { Do: 0, Re: 2, Mi: 4, Fa: 5, Sol: 7, La: 9, Si: 11 };

  // Sufijo de acorde válido: m, maj7, sus4, dim, aug, add9, 7, b5, #9, (9), °, ø, +, -, Δ, 6/9…
  const SUFFIX_RE = /^(?:maj|min|mi|dim|aug|sus|add|alt|no|M|m|Δ|°|ø|o|\+|-|#|b|♯|♭|\d|\(|\)|,|\/(?=\d))*$/;

  const mod12 = (n) => ((n % 12) + 12) % 12;
  const accidental = (s) => (s === '#' || s === '♯' ? 1 : s === 'b' || s === '♭' ? -1 : 0);

  /** Analiza la raíz de una nota (americana o latina). Devuelve {pc, len, latin} o null. */
  function parseNote(str) {
    let m = /^(Do|Re|Mi|Fa|Sol|La|Si)([#b♯♭]?)/.exec(str);
    if (m) {
      const rest = str.slice(m[0].length);
      if (SUFFIX_RE.test(rest.split('/')[0])) return { pc: mod12(LATIN_PC[m[1]] + accidental(m[2])), len: m[0].length, latin: true };
    }
    m = /^([A-G])([#b♯♭]?)/.exec(str);
    if (m) return { pc: mod12(LETTER_PC[m[1]] + accidental(m[2])), len: m[0].length, latin: false };
    return null;
  }

  /** Analiza un acorde completo: raíz, sufijo y bajo (G/B, Sol/Si). */
  function parseChord(str) {
    if (!str) return null;
    const s = String(str).trim();
    const root = parseNote(s);
    if (!root) return null;
    let rest = s.slice(root.len);
    let bass = null;
    const slash = rest.lastIndexOf('/');
    if (slash >= 0) {
      const b = parseNote(rest.slice(slash + 1));
      if (b && b.len === rest.length - slash - 1) {
        bass = b.pc;
        rest = rest.slice(0, slash);
      }
    }
    if (!SUFFIX_RE.test(rest)) return null;
    return { root: root.pc, suffix: rest, bass, latin: root.latin };
  }

  const isChord = (tok) => parseChord(tok) !== null;

  /** Decide si una tonalidad (pc + modo) se escribe con bemoles. */
  function keyPrefersFlats(pc, minor) {
    const major = minor ? mod12(pc + 3) : pc;
    return [5, 10, 3, 8, 1].includes(major); // F, Bb, Eb, Ab, Db
  }

  function noteName(pc, flats, notation) {
    const latin = notation === 'latin';
    const table = flats ? (latin ? LATIN_FLAT : FLAT) : (latin ? LATIN_SHARP : SHARP);
    return table[mod12(pc)];
  }

  /** Normaliza el sufijo para la notación elegida (en latina "m" sigue siendo menor). */
  function chordToString(ch, flats, notation) {
    let out = noteName(ch.root, flats, notation) + ch.suffix;
    if (ch.bass !== null) out += '/' + noteName(ch.bass, flats, notation);
    return out;
  }

  /** Transpone un acorde. Si no es un acorde válido se devuelve tal cual. */
  function transposeChord(str, semis, flats, notation) {
    const ch = parseChord(str);
    if (!ch) return str;
    return chordToString({ root: mod12(ch.root + semis), suffix: ch.suffix, bass: ch.bass === null ? null : mod12(ch.bass + semis) }, flats, notation);
  }

  /** Tonalidad: "G", "Em", "Sol", "Mim", "Bbm"… → {pc, minor} */
  function parseKey(str) {
    const ch = parseChord(str);
    if (!ch) return null;
    const minor = /^(m|min|mi|-)(?!aj)/.test(ch.suffix);
    return { pc: ch.root, minor };
  }

  function keyName(key, notation) {
    if (!key) return '';
    const flats = keyPrefersFlats(key.pc, key.minor);
    return noteName(key.pc, flats, notation) + (key.minor ? 'm' : '');
  }

  /** Nombre largo en español: "Sol mayor", "Mi menor". */
  function keyLongName(key) {
    if (!key) return '';
    const flats = keyPrefersFlats(key.pc, key.minor);
    return noteName(key.pc, flats, 'latin').replace('#', '♯').replace(/b$/, '♭') + (key.minor ? ' menor' : ' mayor');
  }

  function transposeKey(key, semis) {
    return key ? { pc: mod12(key.pc + semis), minor: key.minor } : null;
  }

  /* ------------------------------------------------------------------ *
   * ChordPro
   * ------------------------------------------------------------------ */

  /**
   * Convierte texto ChordPro en una estructura de líneas.
   * Cada línea: {type:'lyrics', segments:[{chord, text}]} | {type:'section', text} | {type:'comment', text} | {type:'empty'}
   * Las directivas {title}, {key}, etc. se devuelven en meta.
   */
  function parseChordPro(src) {
    const meta = {};
    const lines = [];
    let inChorus = false;
    String(src || '').replace(/\r\n?/g, '\n').split('\n').forEach((raw) => {
      const line = raw.replace(/\s+$/, '');
      const dir = /^\s*\{\s*([a-z_]+)\s*(?::\s*(.*?))?\s*\}\s*$/i.exec(line);
      if (dir) {
        const name = dir[1].toLowerCase();
        const val = dir[2] || '';
        if (['title', 't'].includes(name)) meta.title = val;
        else if (['subtitle', 'st'].includes(name)) meta.subtitle = val;
        else if (['artist', 'composer', 'lyricist', 'key', 'capo', 'tempo', 'time'].includes(name)) meta[name] = val;
        else if (['comment', 'c', 'ci', 'comment_italic'].includes(name)) lines.push({ type: 'comment', text: val });
        else if (['soc', 'start_of_chorus'].includes(name)) { inChorus = true; lines.push({ type: 'section', text: val || 'Coro' }); }
        else if (['eoc', 'end_of_chorus'].includes(name)) inChorus = false;
        else if (['sov', 'start_of_verse', 'sob', 'start_of_bridge'].includes(name)) { if (val) lines.push({ type: 'section', text: val }); }
        return;
      }
      if (line.trim() === '') { lines.push({ type: 'empty' }); return; }
      const sec = /^\s*\[?\s*((?:CORO|Coro|ESTRIBILLO|Estribillo|ESTROFA|Estrofa|PUENTE|Puente|ANTÍFONA|Antífona|R\.|Respuesta|Intro|INTRO|Final|FINAL|Solista|SOLISTA|Asamblea|ASAMBLEA|Todos|TODOS)[^\]:]*?)\s*\]?\s*:\s*$/.exec(line);
      if (sec) { lines.push({ type: 'section', text: sec[1] }); return; }
      const segments = [];
      const re = /\[([^\]]*)\]/g;
      let last = 0;
      let m;
      let pendingChord = null;
      while ((m = re.exec(line))) {
        const text = line.slice(last, m.index);
        if (text || pendingChord !== null) segments.push({ chord: pendingChord, text });
        pendingChord = m[1];
        last = re.lastIndex;
      }
      const tail = line.slice(last);
      if (tail || pendingChord !== null) segments.push({ chord: pendingChord, text: tail });
      lines.push({ type: 'lyrics', segments, chorus: inChorus });
    });
    return { meta, lines };
  }

  /** Texto sin acordes (para proyección y búsqueda). */
  function lyricsOnly(src) {
    const { lines } = parseChordPro(String(src || '').split('\n').filter((l) => l.includes('[') || !isChordLine(l)).join('\n'));
    const out = [];
    lines.forEach((l) => {
      if (l.type === 'empty') { if (out.length && out[out.length - 1] !== '') out.push(''); }
      else if (l.type === 'section') out.push(l.text.toUpperCase() + ':');
      else if (l.type === 'lyrics') {
        const t = l.segments.map((s) => s.text).join('').replace(/\s{2,}/g, ' ').trim();
        if (t) out.push(t);
      }
    });
    while (out.length && out[out.length - 1] === '') out.pop();
    return out.join('\n');
  }

  /** Todos los acordes de una canción, en orden de aparición y sin repetir. */
  function chordsInSong(src) {
    const set = [];
    const add = (c) => { if (c && isChord(c) && !set.includes(c)) set.push(c); };
    String(src || '').replace(/\r\n?/g, '\n').split('\n').forEach((line) => {
      if (line.includes('[')) parseChordPro(line).lines.forEach((l) => { if (l.type === 'lyrics') l.segments.forEach((s) => add(s.chord)); });
      else if (isChordLine(line)) line.trim().split(/\s+/).forEach((t) => add(t.replace(/^\(|\)$/g, '')));
    });
    return set;
  }

  /** Transpone una línea de acordes (acordes sobre la letra) sin mover los acordes de su lugar sobre la sílaba. */
  function transposeChordLine(s, semis, flats) {
    s = unglue(s);
    if (!semis) return s;
    const lead = s.match(/^\s*/)[0]; let out = lead, debt = 0;
    s.slice(lead.length).replace(/(\S+)(\s*)/g, (_, tok, sp) => {
      const core = tok.replace(/^\(|\)$/g, '');
      let nt = tok;
      if (isChord(core)) nt = tok.replace(core, transposeChord(core, semis, flats, /^(Do|Re|Mi|Fa|Sol|La|Si)/.test(core) ? 'latin' : 'american'));
      if (!sp || /\t/.test(sp)) { out += nt + sp; debt = 0; return ''; }
      let adj = debt + nt.length - tok.length, n = sp.length;
      if (adj > 0) { const cut = Math.min(adj, n - 1); n -= cut; adj -= cut; } else if (adj < 0) { n -= adj; adj = 0; }
      debt = adj; out += nt + ' '.repeat(n);
      return '';
    });
    return out;
  }

  /** Transpone todo un texto (ChordPro con [acordes] y también líneas de acordes sobre la letra). */
  function transposeChordPro(src, semis, flats, notation) {
    return String(src || '').split('\n').map((line) => (!line.includes('[') && isChordLine(line))
      ? transposeChordLine(line, semis, flats)
      : line.replace(/\[([^\]]*)\]/g, (all, c) => '[' + transposeChord(c, semis, flats, notation) + ']')).join('\n');
  }

  /** ¿La línea contiene solo acordes (formato "acordes sobre la letra")? */
  /**
   * Acordes latinos pegados («LamRe7», «DoSol», «DoSimLamSol»), algo que pasa al convertir un PDF a Word.
   * Devuelve los acordes separados, o null si el texto no son varios acordes pegados.
   */
  function splitGlued(tok) {
    if (!tok || isChord(tok)) return null;
    const parts = tok.split(/(?<=[^/])(?=(?:Do|Re|Mi|Fa|Sol|La|Si))/);
    return parts.length > 1 && parts.every(isChord) ? parts : null;
  }
  function isChordLine(line) {
    const toks = line.trim().split(/\s+/).filter((t) => t && !/^(\||\/|-|x\d+|\(?x\d+\)?|%)$/i.test(t));
    if (!toks.length) return false;
    return toks.every((t) => { const x = t.replace(/^\(|\)$/g, ''); return isChord(x) || !!splitGlued(x); });
  }
  /**
   * Arregla líneas que mezclan acordes y letra («Sol  Lam Sim Gloria a Dios en el cielo Lam Re»), que salen
   * de Word convertidos desde PDF cuando se pierde el ancho de la columna: los acordes van en su propia línea.
   * También acerca a la letra las líneas de acordes que quedaron muy a la derecha (estaban alineadas a la derecha).
   */
  const WORDISH = /^(La|Si|Sol|Mi|Re|Do|Fa|A|E)$/; // palabras que también son acordes: solas no cuentan
  /** «G. C Em» → «G  C Em»: un punto suelto tras un acorde no convierte la línea en letra (los demás acordes no se mueven). */
  function dropChordDots(line) {
    if (!/\S\.(\s|$)/.test(line) || isChordLine(line)) return line;
    const s = line.replace(/\.(?=\s|$)/g, ' ').replace(/\s+$/, ''); const toks = s.trim().split(/\s+/);
    return toks.length > 1 && isChordLine(s) && toks.some((t) => !WORDISH.test(t)) ? s : line;
  }
  /**
   * ¿Los acordes llegaron sin su lugar? Pasa al copiar de un PDF (Google Drive, Chrome, Adobe): todos quedan a la
   * izquierda, con un solo espacio entre ellos, y ya no se puede saber sobre qué sílaba iban.
   */
  function chordsLostPlace(text) {
    const src = String(text || '').split('\n'), ls = src.map(dropChordDots);
    const ch = src.filter((_, i) => { const l = ls[i]; return l.trim() && !l.includes('[') && isChordLine(l) && ls[i + 1] && ls[i + 1].trim() && !isChordLine(ls[i + 1]); });
    return ch.filter((l) => l.trim().split(/\s+/).length > 1).length >= 2 && ch.every((l) => !/^\s|\S\s{2,}\S/.test(l));
  }
  function fixMixedLines(text) {
    const isTok = (t) => { const c = t.replace(/^\(|\)$/g, ''); return isChord(c) || !!splitGlued(c); };
    const out = [];
    const all = String(text || '').split('\n').map(dropChordDots);
    const ind = (l) => (l && l.trim() ? l.match(/^ */)[0].length : null);
    all.forEach((line, li) => {
      if (!line.trim() || line.includes('[') || /^\s*\{/.test(line) || isChordLine(line)) { out.push(line); return; }
      const toks = [...line.matchAll(/\S+/g)].map((m) => ({ t: m[0], i: m.index, ch: isTok(m[0]) }));
      const groups = [];
      for (const k of toks) { const g = groups[groups.length - 1]; if (g && g.ch === k.ch) g.toks.push(k); else groups.push({ ch: k.ch, toks: [k] }); }
      // «Sol»/«La» solos son palabras, salvo al comienzo de un renglón mucho más adentro que los vecinos (era un acorde)
      const near = [ind(all[li - 1]), ind(all[li + 1])].filter((v) => v != null); const deep = near.length && toks[0].i >= Math.min(...near) + 4;
      groups.forEach((g, gi) => { if (g.ch && g.toks.length < 2 && WORDISH.test(g.toks[0].t.replace(/^\(|\)$/g, '')) && !(gi === 0 && deep)) g.ch = false; });
      const segs = [];
      groups.forEach((g) => { const s = segs[segs.length - 1]; if (s && s.ch === g.ch) s.toks.push(...g.toks); else segs.push({ ch: g.ch, toks: [...g.toks] }); });
      if (segs.length < 2 || !segs.some((s) => s.ch) || !segs.some((s) => !s.ch)) { out.push(line); return; }
      segs.forEach((s, k) => {
        const a = s.toks[0].i, last = s.toks[s.toks.length - 1], b = last.i + last.t.length;
        if (s.ch) out.push(unglue(k === 0 ? line.slice(0, b) : line.slice(a, b)));
        else out.push(line.slice(a, b));
      });
    });
    // acordes muy a la derecha de la letra que tienen debajo: se corren para que terminen donde termina la letra
    for (let i = 0; i < out.length - 1; i++) {
      const c = out[i], l = out[i + 1];
      if (!c.trim() || !isChordLine(c) || !l.trim() || isChordLine(l)) continue;
      const lead = c.match(/^ */)[0].length, body = c.trim(), len = l.replace(/\s+$/, '').length;
      if (lead > len) out[i] = ' '.repeat(Math.max(0, len - body.length)) + body;
    }
    return out.join('\n');
  }
  /** En una línea de acordes, separa los acordes pegados sin correr los que vienen después (usa los espacios sobrantes). */
  function unglue(line) {
    if (!/\S/.test(line) || !isChordLine(line)) return line;
    let out = '', debt = 0;
    for (const m of line.matchAll(/(\s+)|(\S+)/g)) {
      if (m[1]) { const n = m[1].length; const take = Math.min(debt, n - 1); debt -= take; out += ' '.repeat(n - take); continue; }
      const parts = splitGlued(m[2].replace(/^\(|\)$/g, ''));
      if (parts && !/^\(|\)$/.test(m[2])) { out += parts.join(' '); debt += parts.length - 1; } else out += m[2];
    }
    return out;
  }

  /**
   * Convierte el formato tradicional:
   *     G         D
   *     Hoy venimos ante Ti
   * a ChordPro: [G]Hoy venimos [D]ante Ti
   * Las posiciones de los acordes se respetan columna por columna.
   */
  function chordsOverLyricsToChordPro(text) {
    const lines = fixMixedLines(String(text || '').replace(/\r\n?/g, '\n')).replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
    const out = [];
    for (let i = 0; i < lines.length; i++) {
      const line = unglue(lines[i]);
      if (line.includes('[') && /\[[^\]]+\]/.test(line)) { out.push(line); continue; }
      if (isChordLine(line)) {
        const chords = [];
        const re = /\S+/g;
        let m;
        while ((m = re.exec(line))) chords.push({ col: m.index, chord: m[0].replace(/^\(|\)$/g, '') });
        const next = lines[i + 1];
        if (next !== undefined && next.trim() !== '' && !isChordLine(next) && !/^\s*\{/.test(next)) {
          let lyric = next;
          const maxCol = chords[chords.length - 1].col;
          if (lyric.length < maxCol) lyric = lyric.padEnd(maxCol, ' ');
          let res = '';
          let pos = 0;
          chords.forEach((c) => {
            res += lyric.slice(pos, c.col) + '[' + c.chord + ']';
            pos = c.col;
          });
          res += lyric.slice(pos);
          out.push(res.replace(/\s+$/, ''));
          i++;
        } else {
          out.push(chords.map((c) => '[' + c.chord + ']').join(' '));
        }
      } else out.push(line);
    }
    return out.join('\n');
  }

  /** Detecta si un texto parece estar en formato "acordes sobre la letra". */
  function looksLikeChordsOverLyrics(text) {
    const lines = String(text || '').split(/\r?\n/);
    return lines.filter(isChordLine).length >= 1 && !/\[[A-GDRMFSL][^\]]*\]/.test(text);
  }

  /* ------------------------------------------------------------------ *
   * Notas de un acorde y digitaciones de guitarra
   * ------------------------------------------------------------------ */

  /** Intervalos (semitonos desde la raíz) de un acorde. required = notas imprescindibles. */
  function chordIntervals(ch) {
    let s = ch.suffix.replace(/♯/g, '#').replace(/♭/g, 'b').replace(/[()]/g, '');
    const tones = new Set([0]);
    const required = new Set([0]);
    let third = 4;
    let fifth = 7;
    if (/^5$/.test(s)) return { tones: [0, 7], required: [0, 7] };
    if (/^(dim7|°7|o7)/.test(s)) { third = 3; fifth = 6; tones.add(9); required.add(9); s = s.replace(/^(dim7|°7|o7)/, ''); }
    else if (/^(ø|m7b5|-7b5|mi7b5)/.test(s)) { third = 3; fifth = 6; tones.add(10); required.add(10); s = s.replace(/^(ø7?|m7b5|-7b5|mi7b5)/, ''); }
    else if (/^(dim|°|o)/.test(s)) { third = 3; fifth = 6; s = s.replace(/^(dim|°|o)/, ''); }
    else if (/^(aug|\+)/.test(s)) { fifth = 8; s = s.replace(/^(aug|\+)/, ''); }
    else if (/^(m|min|mi|-)(?!aj)/.test(s)) { third = 3; s = s.replace(/^(min|mi|m|-)/, ''); }
    if (/sus2/.test(s)) third = 2; else if (/sus4?/.test(s)) third = 5;
    if (/b5/.test(s)) fifth = 6;
    if (/#5|\+5|aug/.test(s)) fifth = 8;
    tones.add(third); required.add(third); tones.add(fifth);
    if (fifth !== 7) required.add(fifth);
    const maj = /(maj|M|Δ)/.test(s);
    const ext = (n) => new RegExp('(^|[^b#\\d])' + n + '(?!\\d)').test(s.replace(/add\d+/g, '').replace(/sus\d?/g, ''));
    let seventh = null;
    if (ext(7) || ext(9) || ext(11) || ext(13)) seventh = maj ? 11 : 10;
    if (seventh !== null && !tones.has(9) && !tones.has(10)) { tones.add(seventh); required.add(seventh); }
    if (/(^|[^\d/])6(?!\d)/.test(s) && !ext(13)) { tones.add(9); required.add(9); }
    if (ext(9) || /add9|add2/.test(s) || /6\/9/.test(s)) { tones.add(2); if (/add9|add2/.test(s)) required.add(2); }
    if (ext(11) || /add11|add4/.test(s)) tones.add(5);
    if (ext(13)) tones.add(9);
    if (/b9/.test(s)) tones.add(1);
    if (/#9/.test(s)) tones.add(3);
    if (/#11/.test(s)) tones.add(6);
    if (/b13/.test(s)) tones.add(8);
    return { tones: [...tones], required: [...required] };
  }

  function chordPitchClasses(str) {
    const ch = parseChord(str);
    if (!ch) return null;
    const { tones, required } = chordIntervals(ch);
    return {
      root: ch.root,
      bass: ch.bass === null ? ch.root : ch.bass,
      tones: tones.map((t) => mod12(ch.root + t)).concat(ch.bass === null ? [] : [ch.bass]),
      required: required.map((t) => mod12(ch.root + t)),
    };
  }

  const TUNINGS = {
    standard: { name: 'Estándar (E A D G B E)', midi: [40, 45, 50, 55, 59, 64] },
    halfdown: { name: 'Medio tono abajo (Eb Ab Db Gb Bb Eb)', midi: [39, 44, 49, 54, 58, 63] },
    dropd: { name: 'Drop D (D A D G B E)', midi: [38, 45, 50, 55, 59, 64] },
    dadgad: { name: 'DADGAD (D A D G A D)', midi: [38, 45, 50, 55, 57, 62] },
    openg: { name: 'Sol abierto (D G D G B D)', midi: [38, 43, 50, 55, 59, 62] },
    opend: { name: 'Re abierto (D A D F# A D)', midi: [38, 45, 50, 54, 57, 62] },
  };

  const voicingCache = new Map();

  /**
   * Busca la mejor digitación tocable de un acorde para una afinación.
   * Recorre posiciones del mástil, combina cuerdas al aire / pisadas / apagadas,
   * y puntúa: notas obligatorias presentes, bajo correcto, ≤4 dedos, poca apertura,
   * posición baja y cuerdas sin apagar en medio.
   * Devuelve {frets:[-1|0..n] (de la 6ª a la 1ª cuerda), baseFret} o null.
   */
  function findVoicing(chordStr, tuningId) {
    const tuning = (TUNINGS[tuningId] || TUNINGS.standard).midi;
    const key = chordStr + '|' + (tuningId || 'standard');
    if (voicingCache.has(key)) return voicingCache.get(key);
    const pcs = chordPitchClasses(chordStr);
    if (!pcs) return null;
    const toneSet = new Set(pcs.tones);
    const n = tuning.length;
    let best = null;
    let bestScore = -Infinity;
    for (let w = 0; w <= 9; w++) {
      const options = tuning.map((open) => {
        const o = [-1];
        if (toneSet.has(mod12(open))) o.push(0);
        for (let f = Math.max(1, w); f <= w + 3; f++) if (toneSet.has(mod12(open + f))) o.push(f);
        return o;
      });
      const cur = new Array(n);
      const rec = (i) => {
        if (i === n) {
          const sc = scoreVoicing(cur, tuning, pcs, w);
          if (sc > bestScore) { bestScore = sc; best = cur.slice(); }
          return;
        }
        for (const f of options[i]) { cur[i] = f; rec(i + 1); }
      };
      rec(0);
    }
    let result = null;
    if (best && bestScore > -1000) {
      const fretted = best.filter((f) => f > 0);
      const min = fretted.length ? Math.min(...fretted) : 1;
      const max = fretted.length ? Math.max(...fretted) : 1;
      result = { frets: best, baseFret: max <= 4 ? 1 : min };
    }
    voicingCache.set(key, result);
    return result;
  }

  function scoreVoicing(frets, tuning, pcs, window) {
    const sounding = [];
    frets.forEach((f, i) => { if (f >= 0) sounding.push({ i, f, pc: mod12(tuning[i] + f) }); });
    if (sounding.length < 3) return -Infinity;
    const present = new Set(sounding.map((s) => s.pc));
    for (const r of pcs.required) if (!present.has(r)) return -Infinity;
    if (sounding[0].pc !== pcs.bass) return -Infinity;
    // cuerdas apagadas entre cuerdas que suenan
    const first = sounding[0].i;
    const last = sounding[sounding.length - 1].i;
    let inner = 0;
    for (let i = first; i <= last; i++) if (frets[i] < 0) inner++;
    if (inner > 1) return -Infinity;
    const fretted = sounding.filter((s) => s.f > 0);
    let fingers = fretted.length;
    if (fretted.length) {
      const min = Math.min(...fretted.map((s) => s.f));
      const max = Math.max(...fretted.map((s) => s.f));
      if (max - min > 3) return -Infinity;
      const atMin = fretted.filter((s) => s.f === min);
      if (atMin.length > 1) {
        // cejilla posible si ninguna cuerda al aire queda bajo la cejilla
        const from = atMin[0].i;
        const barreOk = sounding.every((s) => s.i < from || s.f !== 0);
        if (barreOk) fingers = fretted.length - atMin.length + 1;
      }
      if (fingers > 4) return -Infinity;
      if (min < window && window > 0) return -Infinity;
    }
    let score = 0;
    score += sounding.length * 3;
    score -= inner * 6;
    score -= (frets.length - 1 - last) * 8; // cuerdas agudas apagadas
    score -= first * 1.5;
    score += sounding.filter((s) => s.f === 0).length * 1.2;
    const avg = fretted.length ? fretted.reduce((a, s) => a + s.f, 0) / fretted.length : 0;
    score -= avg * 1.6;
    const opens = sounding.filter((s) => s.f === 0).length;
    if (opens && fretted.length && Math.max(...fretted.map((s) => s.f)) >= 4) score -= opens * 5; // cuerdas al aire con posiciones altas: incómodo
    if (opens && fretted.length) { // nota al aire entre notas pisadas en la misma zona aguda
      const hiOpen = sounding.some((s) => s.f === 0 && fretted.some((x) => x.i < s.i) && fretted.some((x) => x.i > s.i));
      if (hiOpen && Math.min(...fretted.map((s) => s.f)) >= 1 && fretted.length >= 3) score -= 3;
    }
    if (fretted.length) score -= (Math.max(...fretted.map((s) => s.f)) - Math.min(...fretted.map((s) => s.f))) * 1.5;
    score -= fingers * 0.8;
    pcs.tones.forEach((t) => { if (present.has(t)) score += 1.5; });
    return score;
  }

  /* ------------------------------------------------------------------ *
   * Utilidades de texto
   * ------------------------------------------------------------------ */
  const normalize = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w\s#]/g, ' ').replace(/\s+/g, ' ').trim();

  const Music = {
    SHARP, FLAT, LATIN_SHARP, LATIN_FLAT, TUNINGS,
    mod12, parseNote, parseChord, isChord, keyPrefersFlats, noteName, chordToString,
    transposeChord, parseKey, keyName, keyLongName, transposeKey,
    parseChordPro, lyricsOnly, chordsInSong, transposeChordPro, transposeChordLine, isChordLine, splitGlued, unglue, fixMixedLines, dropChordDots, chordsLostPlace,
    chordsOverLyricsToChordPro, looksLikeChordsOverLyrics,
    chordIntervals, chordPitchClasses, findVoicing, normalize,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Music;
  else root.Music = Music;
})(typeof self !== 'undefined' ? self : this);
