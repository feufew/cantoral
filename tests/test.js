// Pruebas automáticas: node tests/test.js
const assert = require('assert');
const M = require('../js/music.js');
const C = require('../js/calendar.js');

let ok = 0, fail = 0;
function t(name, fn) {
  try { fn(); ok++; } catch (e) { fail++; console.error('✗ ' + name + '\n   ' + e.message); }
}

/* ---------- Música ---------- */
t('parse americano y latino', () => {
  assert.strictEqual(M.parseChord('Am7').root, 9);
  assert.strictEqual(M.parseChord('Lam').root, 9);
  assert.strictEqual(M.parseChord('Sol7').root, 7);
  assert.strictEqual(M.parseChord('Fadd9').root, 5);
  assert.strictEqual(M.parseChord('Fa#m').root, 6);
  assert.strictEqual(M.parseChord('G/B').bass, 11);
  assert.strictEqual(M.parseChord('C6/9').bass, null);
  assert.strictEqual(M.parseChord('Hola'), null);
  assert.strictEqual(M.isChord('Aleluya'), false);
});
t('transposición por semitonos (escala cromática)', () => {
  const seq = []; for (let i = 0; i < 12; i++) seq.push(M.transposeChord('C', i, false, 'latin'));
  assert.deepStrictEqual(seq, M.LATIN_SHARP);
});
t('transposición conserva sufijos y bajos', () => {
  assert.strictEqual(M.transposeChord('Am7/G', 2, false), 'Bm7/A');
  assert.strictEqual(M.transposeChord('F#m7b5', -1, false), 'Fm7b5');
  assert.strictEqual(M.transposeChord('Csus4', 5, true), 'Fsus4');
  assert.strictEqual(M.transposeChord('Bdim7', 1, false), 'Cdim7');
  assert.strictEqual(M.transposeChord('Eaug', 1, true), 'Faug');
  assert.strictEqual(M.transposeChord('Gmaj7', -2, true), 'Fmaj7');
  assert.strictEqual(M.transposeChord('D7(b9)', 3, true), 'F7(b9)');
  assert.strictEqual(M.transposeChord('Sol/Si', 2, false, 'latin'), 'La/Do#');
});
t('ortografía según tonalidad', () => {
  assert.strictEqual(M.keyPrefersFlats(5, false), true);  // Fa mayor
  assert.strictEqual(M.keyPrefersFlats(7, false), false); // Sol mayor
  assert.strictEqual(M.keyPrefersFlats(2, true), true);   // Re menor
  assert.strictEqual(M.keyName(M.parseKey('Em'), 'latin'), 'Mim');
  assert.strictEqual(M.keyLongName(M.transposeKey(M.parseKey('C'), 10)), 'Si♭ mayor');
});
t('ChordPro: segmentos y solo letra', () => {
  const p = M.parseChordPro('[G]Hoy venimos [D]ante Ti');
  assert.deepStrictEqual(p.lines[0].segments, [{ chord: 'G', text: 'Hoy venimos ' }, { chord: 'D', text: 'ante Ti' }]);
  assert.strictEqual(M.lyricsOnly('{title: X}\n[G]Hoy [D]ven\n\n[C] [G]'), 'Hoy ven');
});
t('acordes sobre la letra → ChordPro (columnas)', () => {
  const src = 'G           D\nHoy venimos ante Ti, Señor\nEm          C\nCon el corazón lleno de amor';
  assert.strictEqual(M.chordsOverLyricsToChordPro(src), '[G]Hoy venimos [D]ante Ti, Señor\n[Em]Con el coraz[C]ón lleno de amor');
});
t('transponer texto ChordPro conserva la letra', () => {
  assert.strictEqual(M.transposeChordPro('[G]Hoy [D/F#]ven', 2, false), '[A]Hoy [E/G#]ven');
});
t('notas del acorde', () => {
  assert.deepStrictEqual(M.chordPitchClasses('Cmaj7').tones.sort((a, b) => a - b), [0, 4, 7, 11]);
  assert.deepStrictEqual(M.chordPitchClasses('Am').tones.sort((a, b) => a - b), [0, 4, 9]);
  assert.deepStrictEqual(M.chordPitchClasses('G7').tones.sort((a, b) => a - b), [2, 5, 7, 11]);
  assert.deepStrictEqual(M.chordPitchClasses('Dsus4').tones.sort((a, b) => a - b), [2, 7, 9]);
});
t('digitaciones de guitarra estándar', () => {
  assert.deepStrictEqual(M.findVoicing('C').frets, [-1, 3, 2, 0, 1, 0]);
  assert.deepStrictEqual(M.findVoicing('Em').frets, [0, 2, 2, 0, 0, 0]);
  assert.deepStrictEqual(M.findVoicing('Am').frets, [-1, 0, 2, 2, 1, 0]);
  assert.deepStrictEqual(M.findVoicing('D').frets, [-1, -1, 0, 2, 3, 2]);
  const g = M.findVoicing('G').frets; assert.strictEqual(g[0], 3);
  const f = M.findVoicing('F').frets; assert.strictEqual(f[0] === 1 || f[1] === -1 || f[0] === -1, true);
  assert.ok(M.findVoicing('Bbmaj7'));
  assert.ok(M.findVoicing('C#m7b5'));
  assert.ok(M.findVoicing('D', 'dadgad'));
});

/* ---------- Calendario ---------- */
const k = C.key;
t('Pascua', () => {
  assert.strictEqual(k(C.easter(2024)), '2024-03-31');
  assert.strictEqual(k(C.easter(2025)), '2025-04-20');
  assert.strictEqual(k(C.easter(2026)), '2026-04-05');
  assert.strictEqual(k(C.easter(2027)), '2027-03-28');
  assert.strictEqual(k(C.easter(2038)), '2038-04-25');
});
t('Adviento y fechas móviles 2026', () => {
  assert.strictEqual(k(C.advent1(2025)), '2025-11-30');
  assert.strictEqual(k(C.advent1(2026)), '2026-11-29');
  const m = C.movable(2026);
  assert.strictEqual(k(m.ashWednesday), '2026-02-18');
  assert.strictEqual(k(m.pentecost), '2026-05-24');
  assert.strictEqual(k(m.christKing), '2026-11-22');
  assert.strictEqual(k(m.epiphany), '2026-01-04');
  assert.strictEqual(k(m.baptism), '2026-01-11');
});
const day = (d) => C.getDay(d);
t('días concretos', () => {
  let x = day('2026-12-13');
  assert.strictEqual(x.celebration, 'III Domingo de Adviento'); assert.strictEqual(x.color, 'rosa');
  assert.strictEqual(x.cycle, 'B'); assert.strictEqual(x.ferialYear, 'I');
  x = day('2026-03-01'); assert.strictEqual(x.cycle, 'A'); assert.strictEqual(x.celebration, 'II Domingo de Cuaresma');
  assert.strictEqual(day('2026-01-18').celebration, 'II Domingo del Tiempo Ordinario');
  assert.strictEqual(day('2026-11-15').celebration, 'XXXIII Domingo del Tiempo Ordinario');
  assert.strictEqual(day('2026-02-02').celebration, 'Presentación del Señor');
  assert.strictEqual(day('2026-02-18').celebration, 'Miércoles de Ceniza');
  assert.strictEqual(day('2026-04-03').color, 'rojo');
  assert.strictEqual(day('2026-05-24').color, 'rojo');
  assert.strictEqual(day('2026-06-07').celebration, 'Santísimo Cuerpo y Sangre de Cristo');
  assert.strictEqual(day('2026-01-01').celebration, 'Santa María, Madre de Dios');
  assert.strictEqual(day('2026-01-04').celebration, 'Epifanía del Señor');
  assert.strictEqual(day('2025-11-02').celebration, 'Conmemoración de todos los fieles difuntos');
  assert.strictEqual(day('2026-12-25').celebration, 'Natividad del Señor');
});
t('traslados', () => {
  assert.ok(day('2024-12-09').celebration.startsWith('Inmaculada Concepción'));
  assert.strictEqual(day('2024-12-08').celebration, 'II Domingo de Adviento');
  assert.ok(day('2024-04-08').celebration.startsWith('Anunciación del Señor'));
  assert.ok(day('2026-03-19').celebration.startsWith('San José'));
  // 2035: 19 de marzo cae en Lunes Santo → se anticipa al sábado 17
  assert.ok(day('2035-03-17').celebration.startsWith('San José'), day('2035-03-17').celebration);
});
t('memorias: Cuaresma = conmemoración; domingo la omite', () => {
  const x = day('2026-03-07'); // sábado de Cuaresma
  assert.strictEqual(x.commemorations[0].name, 'Santas Perpetua y Felicidad, mártires');
  assert.strictEqual(day('2026-10-04').celebration, 'XXVII Domingo del Tiempo Ordinario');
  assert.strictEqual(day('2026-10-15').celebration, 'Santa Teresa de Jesús, virgen y doctora');
});
t('Ecuador: propio marcado para verificar', () => {
  const x = day('2026-05-26');
  assert.ok(x.celebration.includes('Mariana de Jesús')); assert.strictEqual(x.verificar, true);
});
t('todos los días 1990-2100 calculan sin error', () => {
  for (let y = 1990; y <= 2100; y++) { const ys = C.computeYear(y); if (ys.size < 365) throw new Error('año ' + y); ys.forEach((v) => { if (!v.winner.name || !v.winner.color) throw new Error(y + ' sin nombre'); }); }
});

t('punto suelto tras un acorde', () => {
  assert.strictEqual(M.dropChordDots('G. C Em C D G'), 'G  C Em C D G');
  assert.strictEqual(M.dropChordDots('La. Sol.'), 'La. Sol.');
  assert.strictEqual(M.dropChordDots('La, la, la.'), 'La, la, la.');
  assert.strictEqual(M.fixMixedLines('G.   C\nletra de prueba'), 'G    C\nletra de prueba');
});
t('acordes que perdieron su lugar al copiar de un PDF', () => {
  assert.strictEqual(M.chordsLostPlace('G C G D7 G\nletra de prueba uno\nG. C Em\nletra de prueba dos'), true);
  assert.strictEqual(M.chordsLostPlace('G    C    G\nletra de prueba uno\n  C  Em\nletra de prueba dos'), false);
  assert.strictEqual(M.chordsLostPlace('G\nletra de prueba uno\nC\nletra de prueba dos'), false);
  assert.strictEqual(M.chordsLostPlace('G C D\n\nletra sola\notra letra'), false);
});
console.log(`\n${ok} pruebas correctas, ${fail} fallidas`);
process.exit(fail ? 1 : 0);
