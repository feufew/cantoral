/*
 * calendar.js — Calendario litúrgico (Rito Romano, Misal de Pablo VI).
 *
 * Se CALCULA, no se copia: Pascua (algoritmo gregoriano), tiempos, semanas,
 * ciclo dominical (A/B/C), año ferial (I/II), colores y la precedencia de
 * celebraciones según las Normas Universales sobre el Año Litúrgico (NUALC, n. 59)
 * en una versión simplificada (ver README, sección "Limitaciones").
 *
 * El santoral incluido contiene las solemnidades, fiestas y memorias obligatorias
 * del Calendario Romano General, más algunas memorias libres marianas.
 * Las celebraciones propias de Ecuador están marcadas `verificar: true`: su rango
 * debe confirmarse con el Ordo de la Conferencia Episcopal Ecuatoriana. El usuario
 * puede añadir/editar celebraciones locales desde la app (se guardan en la BD).
 *
 * Las LECTURAS no se reproducen: se enlaza a una fuente oficial configurable.
 */
(function (root) {
  'use strict';

  const DAY = 86400000;
  const D = (y, m, d) => new Date(Date.UTC(y, m - 1, d));
  const add = (date, n) => new Date(date.getTime() + n * DAY);
  const dow = (date) => date.getUTCDay();
  const key = (date) => date.toISOString().slice(0, 10);
  const diffDays = (a, b) => Math.round((a - b) / DAY);
  const sundayOnOrBefore = (date) => add(date, -dow(date));
  const sundayAfter = (date) => add(date, 7 - dow(date));
  const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return D(y, m, d); };

  /** Domingo de Pascua — algoritmo anónimo gregoriano (Meeus/Jones/Butcher). */
  function easter(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return D(y, month, day);
  }

  /** Primer domingo de Adviento del año civil y. */
  function advent1(y) {
    const xmas = D(y, 12, 25);
    const w = dow(xmas);
    return add(xmas, -(w === 0 ? 7 : w) - 21);
  }

  const DEFAULT_OPTIONS = { epiphanySunday: true, ascensionSunday: true, corpusSunday: true };

  /** Fechas móviles de un año civil. */
  function movable(y, opt) {
    const o = Object.assign({}, DEFAULT_OPTIONS, opt || {});
    const E = easter(y);
    let epiphany = D(y, 1, 6);
    if (o.epiphanySunday) { const j2 = D(y, 1, 2); epiphany = add(j2, (7 - dow(j2)) % 7); }
    let baptism = sundayAfter(D(y, 1, 6));
    if (o.epiphanySunday && epiphany.getUTCDate() >= 7) baptism = add(epiphany, 1);
    const xmas = D(y, 12, 25);
    let holyFamily = D(y, 12, 30);
    for (let d = 26; d <= 31; d++) if (dow(D(y, 12, d)) === 0) holyFamily = D(y, 12, d);
    return {
      easter: E, epiphany, baptism, holyFamily, christmas: xmas,
      ashWednesday: add(E, -46), palmSunday: add(E, -7), holyThursday: add(E, -3),
      goodFriday: add(E, -2), holySaturday: add(E, -1), divineMercy: add(E, 7),
      ascension: add(E, o.ascensionSunday ? 42 : 39), pentecost: add(E, 49),
      maryMotherChurch: add(E, 50), trinity: add(E, 56), corpus: add(E, o.corpusSunday ? 63 : 60),
      sacredHeart: add(E, 68), immaculateHeart: add(E, 69),
      advent1: advent1(y), christKing: add(advent1(y), -7),
    };
  }

  /* Rangos (número menor = mayor precedencia). */
  const RANK = { TRIDUUM: 1, P2: 2, SOL: 3, SOL_PROPER: 4, FEAST_LORD: 5, SUNDAY: 6, FEAST: 7, FEAST_PROPER: 8, PRIV_WEEKDAY: 9, MEMORIAL: 10, OPTIONAL: 12, WEEKDAY: 13 };
  const RANK_LABEL = { S: 'Solemnidad', F: 'Fiesta', M: 'Memoria obligatoria', m: 'Memoria libre' };

  const SEASONS = {
    adviento: { name: 'Adviento', color: 'morado' },
    navidad: { name: 'Navidad', color: 'blanco' },
    ordinario: { name: 'Tiempo Ordinario', color: 'verde' },
    cuaresma: { name: 'Cuaresma', color: 'morado' },
    'semana-santa': { name: 'Semana Santa', color: 'morado' },
    triduo: { name: 'Triduo Pascual', color: 'blanco' },
    pascua: { name: 'Pascua', color: 'blanco' },
  };

  const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI', 'XXII', 'XXIII', 'XXIV', 'XXV', 'XXVI', 'XXVII', 'XXVIII', 'XXIX', 'XXX', 'XXXI', 'XXXII', 'XXXIII', 'XXXIV'];
  const ORD = ['', 'Primer', 'Segundo', 'Tercer', 'Cuarto', 'Quinto', 'Sexto', 'Séptimo'];

  /**
   * Santoral fijo (Calendario Romano General).
   * r: S/F/M/m · c: color · t: tipo (senor|mariana|santo|difuntos) · tiempos sugeridos para cantos
   */
  const SANCTORAL = [
    [1, 1, 'Santa María, Madre de Dios', 'S', 'blanco', 'mariana'],
    [1, 2, 'Santos Basilio Magno y Gregorio Nacianceno, obispos y doctores', 'M', 'blanco', 'santo'],
    [1, 17, 'San Antonio, abad', 'M', 'blanco', 'santo'],
    [1, 21, 'Santa Inés, virgen y mártir', 'M', 'rojo', 'santo'],
    [1, 24, 'San Francisco de Sales, obispo y doctor', 'M', 'blanco', 'santo'],
    [1, 25, 'Conversión de San Pablo, apóstol', 'F', 'blanco', 'santo'],
    [1, 26, 'Santos Timoteo y Tito, obispos', 'M', 'blanco', 'santo'],
    [1, 28, 'Santo Tomás de Aquino, presbítero y doctor', 'M', 'blanco', 'santo'],
    [1, 31, 'San Juan Bosco, presbítero', 'M', 'blanco', 'santo'],
    [2, 2, 'Presentación del Señor', 'F', 'blanco', 'senor'],
    [2, 5, 'Santa Águeda, virgen y mártir', 'M', 'rojo', 'santo'],
    [2, 6, 'Santos Pablo Miki y compañeros, mártires', 'M', 'rojo', 'santo'],
    [2, 10, 'Santa Escolástica, virgen', 'M', 'blanco', 'santo'],
    [2, 11, 'Nuestra Señora de Lourdes', 'm', 'blanco', 'mariana'],
    [2, 14, 'Santos Cirilo, monje, y Metodio, obispo', 'M', 'blanco', 'santo'],
    [2, 22, 'Cátedra de San Pedro, apóstol', 'F', 'blanco', 'santo'],
    [2, 23, 'San Policarpo, obispo y mártir', 'M', 'rojo', 'santo'],
    [3, 7, 'Santas Perpetua y Felicidad, mártires', 'M', 'rojo', 'santo'],
    [3, 19, 'San José, esposo de la Virgen María', 'S', 'blanco', 'santo'],
    [3, 25, 'Anunciación del Señor', 'S', 'blanco', 'senor'],
    [4, 7, 'San Juan Bautista de la Salle, presbítero', 'M', 'blanco', 'santo'],
    [4, 11, 'San Estanislao, obispo y mártir', 'M', 'rojo', 'santo'],
    [4, 25, 'San Marcos, evangelista', 'F', 'rojo', 'santo'],
    [4, 29, 'Santa Catalina de Siena, virgen y doctora', 'M', 'blanco', 'santo'],
    [5, 1, 'San José Obrero', 'm', 'blanco', 'santo'],
    [5, 2, 'San Atanasio, obispo y doctor', 'M', 'blanco', 'santo'],
    [5, 3, 'Santos Felipe y Santiago, apóstoles', 'F', 'rojo', 'santo'],
    [5, 13, 'Nuestra Señora de Fátima', 'm', 'blanco', 'mariana'],
    [5, 14, 'San Matías, apóstol', 'F', 'rojo', 'santo'],
    [5, 26, 'San Felipe Neri, presbítero', 'M', 'blanco', 'santo'],
    [5, 31, 'Visitación de la Virgen María', 'F', 'blanco', 'mariana'],
    [6, 1, 'San Justino, mártir', 'M', 'rojo', 'santo'],
    [6, 3, 'Santos Carlos Lwanga y compañeros, mártires', 'M', 'rojo', 'santo'],
    [6, 5, 'San Bonifacio, obispo y mártir', 'M', 'rojo', 'santo'],
    [6, 11, 'San Bernabé, apóstol', 'M', 'rojo', 'santo'],
    [6, 13, 'San Antonio de Padua, presbítero y doctor', 'M', 'blanco', 'santo'],
    [6, 21, 'San Luis Gonzaga, religioso', 'M', 'blanco', 'santo'],
    [6, 24, 'Natividad de San Juan Bautista', 'S', 'blanco', 'santo'],
    [6, 28, 'San Ireneo, obispo, mártir y doctor', 'M', 'rojo', 'santo'],
    [6, 29, 'Santos Pedro y Pablo, apóstoles', 'S', 'rojo', 'santo'],
    [7, 3, 'Santo Tomás, apóstol', 'F', 'rojo', 'santo'],
    [7, 11, 'San Benito, abad', 'M', 'blanco', 'santo'],
    [7, 15, 'San Buenaventura, obispo y doctor', 'M', 'blanco', 'santo'],
    [7, 16, 'Nuestra Señora del Carmen', 'm', 'blanco', 'mariana'],
    [7, 22, 'Santa María Magdalena', 'F', 'blanco', 'santo'],
    [7, 25, 'Santiago, apóstol', 'F', 'rojo', 'santo'],
    [7, 26, 'Santos Joaquín y Ana, padres de la Virgen María', 'M', 'blanco', 'santo'],
    [7, 29, 'Santos Marta, María y Lázaro', 'M', 'blanco', 'santo'],
    [7, 31, 'San Ignacio de Loyola, presbítero', 'M', 'blanco', 'santo'],
    [8, 1, 'San Alfonso María de Ligorio, obispo y doctor', 'M', 'blanco', 'santo'],
    [8, 4, 'San Juan María Vianney, presbítero', 'M', 'blanco', 'santo'],
    [8, 6, 'Transfiguración del Señor', 'F', 'blanco', 'senor'],
    [8, 8, 'Santo Domingo de Guzmán, presbítero', 'M', 'blanco', 'santo'],
    [8, 10, 'San Lorenzo, diácono y mártir', 'F', 'rojo', 'santo'],
    [8, 11, 'Santa Clara, virgen', 'M', 'blanco', 'santo'],
    [8, 14, 'San Maximiliano María Kolbe, presbítero y mártir', 'M', 'rojo', 'santo'],
    [8, 15, 'Asunción de la Virgen María', 'S', 'blanco', 'mariana'],
    [8, 20, 'San Bernardo, abad y doctor', 'M', 'blanco', 'santo'],
    [8, 21, 'San Pío X, papa', 'M', 'blanco', 'santo'],
    [8, 22, 'Santa María Virgen, Reina', 'M', 'blanco', 'mariana'],
    [8, 24, 'San Bartolomé, apóstol', 'F', 'rojo', 'santo'],
    [8, 27, 'Santa Mónica', 'M', 'blanco', 'santo'],
    [8, 28, 'San Agustín, obispo y doctor', 'M', 'blanco', 'santo'],
    [8, 29, 'Martirio de San Juan Bautista', 'M', 'rojo', 'santo'],
    [9, 3, 'San Gregorio Magno, papa y doctor', 'M', 'blanco', 'santo'],
    [9, 8, 'Natividad de la Virgen María', 'F', 'blanco', 'mariana'],
    [9, 13, 'San Juan Crisóstomo, obispo y doctor', 'M', 'blanco', 'santo'],
    [9, 14, 'Exaltación de la Santa Cruz', 'F', 'rojo', 'senor'],
    [9, 15, 'Nuestra Señora de los Dolores', 'M', 'blanco', 'mariana'],
    [9, 16, 'Santos Cornelio, papa, y Cipriano, obispo, mártires', 'M', 'rojo', 'santo'],
    [9, 20, 'Santos Andrés Kim Taegon, Pablo Chong Hasang y compañeros, mártires', 'M', 'rojo', 'santo'],
    [9, 21, 'San Mateo, apóstol y evangelista', 'F', 'rojo', 'santo'],
    [9, 23, 'San Pío de Pietrelcina, presbítero', 'M', 'blanco', 'santo'],
    [9, 27, 'San Vicente de Paúl, presbítero', 'M', 'blanco', 'santo'],
    [9, 29, 'Santos Miguel, Gabriel y Rafael, arcángeles', 'F', 'blanco', 'santo'],
    [9, 30, 'San Jerónimo, presbítero y doctor', 'M', 'blanco', 'santo'],
    [10, 1, 'Santa Teresa del Niño Jesús, virgen y doctora', 'M', 'blanco', 'santo'],
    [10, 2, 'Santos Ángeles Custodios', 'M', 'blanco', 'santo'],
    [10, 4, 'San Francisco de Asís', 'M', 'blanco', 'santo'],
    [10, 7, 'Nuestra Señora del Rosario', 'M', 'blanco', 'mariana'],
    [10, 15, 'Santa Teresa de Jesús, virgen y doctora', 'M', 'blanco', 'santo'],
    [10, 17, 'San Ignacio de Antioquía, obispo y mártir', 'M', 'rojo', 'santo'],
    [10, 18, 'San Lucas, evangelista', 'F', 'rojo', 'santo'],
    [10, 28, 'Santos Simón y Judas, apóstoles', 'F', 'rojo', 'santo'],
    [11, 1, 'Todos los Santos', 'S', 'blanco', 'santo'],
    [11, 2, 'Conmemoración de todos los fieles difuntos', 'D', 'morado', 'difuntos'],
    [11, 4, 'San Carlos Borromeo, obispo', 'M', 'blanco', 'santo'],
    [11, 9, 'Dedicación de la Basílica de Letrán', 'F', 'blanco', 'senor'],
    [11, 10, 'San León Magno, papa y doctor', 'M', 'blanco', 'santo'],
    [11, 11, 'San Martín de Tours, obispo', 'M', 'blanco', 'santo'],
    [11, 12, 'San Josafat, obispo y mártir', 'M', 'rojo', 'santo'],
    [11, 17, 'Santa Isabel de Hungría, religiosa', 'M', 'blanco', 'santo'],
    [11, 21, 'Presentación de la Virgen María', 'M', 'blanco', 'mariana'],
    [11, 22, 'Santa Cecilia, virgen y mártir', 'M', 'rojo', 'santo'],
    [11, 24, 'Santos Andrés Dung-Lac y compañeros, mártires', 'M', 'rojo', 'santo'],
    [11, 30, 'San Andrés, apóstol', 'F', 'rojo', 'santo'],
    [12, 3, 'San Francisco Javier, presbítero', 'M', 'blanco', 'santo'],
    [12, 7, 'San Ambrosio, obispo y doctor', 'M', 'blanco', 'santo'],
    [12, 8, 'Inmaculada Concepción de la Virgen María', 'S', 'blanco', 'mariana'],
    [12, 12, 'Nuestra Señora de Guadalupe, Patrona de América', 'F', 'blanco', 'mariana', 'Fiesta en el calendario propio de América Latina'],
    [12, 13, 'Santa Lucía, virgen y mártir', 'M', 'rojo', 'santo'],
    [12, 14, 'San Juan de la Cruz, presbítero y doctor', 'M', 'blanco', 'santo'],
    [12, 26, 'San Esteban, protomártir', 'F', 'rojo', 'santo'],
    [12, 27, 'San Juan, apóstol y evangelista', 'F', 'blanco', 'santo'],
    [12, 28, 'Santos Inocentes, mártires', 'F', 'rojo', 'santo'],
  ].map(([m, d, name, r, color, type, note]) => ({ m, d, name, r, color, type, note: note || '', region: 'universal' }));

  /** Propio de Ecuador — rango a verificar con el Ordo de la CEE. Reemplazan al universal ese día. */
  const ECUADOR = [
    { m: 2, d: 9, name: 'San Miguel Febres Cordero (Santo Hermano Miguel), religioso', r: 'M', color: 'blanco', type: 'santo' },
    { m: 5, d: 26, name: 'Santa Mariana de Jesús Paredes, virgen, patrona de Ecuador', r: 'F', color: 'blanco', type: 'santo' },
  ].map((c) => Object.assign(c, { region: 'ecuador', verificar: true, note: 'Propio de Ecuador: verifique el rango en el Ordo de la Conferencia Episcopal Ecuatoriana.' }));

  function rankOfSanctoral(r, proper, type) {
    if (r === 'F' && type === 'senor') return RANK.FEAST_LORD;
    if (r === 'S') return proper ? RANK.SOL_PROPER : RANK.SOL;
    if (r === 'D') return RANK.SOL; // Fieles difuntos: tabla n. 3
    if (r === 'F') return proper ? RANK.FEAST_PROPER : RANK.FEAST;
    if (r === 'M') return RANK.MEMORIAL;
    return RANK.OPTIONAL;
  }

  /** Parte "temporal" del día (tiempo, semana, nombre propio de la fecha). */
  function temporal(date, opt) {
    const y = date.getUTCFullYear();
    const cur = movable(y, opt);
    const prev = movable(y - 1, opt);
    const w = dow(date);
    const t = { date, weekday: WEEKDAYS[w], isSunday: w === 0 };
    // Año litúrgico (nombrado por el año civil en que termina)
    const litYear = date >= cur.advent1 ? y + 1 : y;
    t.litYear = litYear;
    t.cycle = ['C', 'A', 'B'][litYear % 3];
    t.ferialYear = litYear % 2 ? 'I' : 'II';
    const k = key(date);
    const is = (d) => key(d) === k;

    const set = (season, name, rank, color, extra) => Object.assign(t, { season, name, rank, color }, extra || {});

    if (date >= cur.advent1) {
      if (date < cur.christmas) {
        const week = Math.floor(diffDays(date, cur.advent1) / 7) + 1;
        if (t.isSunday) set('adviento', `${ROMAN[week]} Domingo de Adviento`, RANK.P2, week === 3 ? 'rosa' : 'morado', { week, key: 'adviento-' + week });
        else if (date.getUTCDate() >= 17) set('adviento', `${t.weekday} ${date.getUTCDate()} de diciembre (ferias mayores de Adviento)`, RANK.PRIV_WEEKDAY, 'morado', { week });
        else set('adviento', `${t.weekday} de la ${ROMAN[week]} semana de Adviento`, RANK.WEEKDAY, 'morado', { week });
        return t;
      }
      // Navidad (25-31 dic)
      if (is(cur.christmas)) return set('navidad', 'Natividad del Señor', RANK.P2, 'blanco', { key: 'navidad' });
      if (is(cur.holyFamily)) return set('navidad', 'Sagrada Familia de Jesús, María y José', RANK.FEAST_LORD, 'blanco', { key: 'sagrada-familia' });
      return set('navidad', `${t.weekday}, ${date.getUTCDate() - 24}º día de la Octava de Navidad`, RANK.PRIV_WEEKDAY, 'blanco', { octave: true });
    }
    // Enero hasta el Bautismo: Tiempo de Navidad
    if (date <= cur.baptism) {
      if (is(cur.baptism)) return set('navidad', 'Bautismo del Señor', RANK.FEAST_LORD, 'blanco', { key: 'bautismo' });
      if (is(cur.epiphany)) return set('navidad', 'Epifanía del Señor', RANK.P2, 'blanco', { key: 'epifania' });
      if (date.getUTCDate() === 1) return set('navidad', 'Octava de Navidad', RANK.PRIV_WEEKDAY, 'blanco', { octave: true });
      if (t.isSunday) return set('navidad', 'II Domingo después de Navidad', RANK.SUNDAY, 'blanco');
      return set('navidad', `${t.weekday} del Tiempo de Navidad`, RANK.WEEKDAY, 'blanco');
    }
    if (date < cur.ashWednesday) {
      const week = diffDays(sundayOnOrBefore(date), sundayOnOrBefore(cur.baptism)) / 7 + 1;
      return ordinary(t, week);
    }
    if (date < cur.palmSunday) {
      if (is(cur.ashWednesday)) return set('cuaresma', 'Miércoles de Ceniza', RANK.P2, 'morado', { key: 'ceniza' });
      if (date < add(cur.ashWednesday, 4)) return set('cuaresma', `${t.weekday} después de Ceniza`, RANK.PRIV_WEEKDAY, 'morado');
      const week = diffDays(sundayOnOrBefore(date), add(cur.ashWednesday, 4)) / 7 + 1;
      if (t.isSunday) return set('cuaresma', `${ROMAN[week]} Domingo de Cuaresma`, RANK.P2, week === 4 ? 'rosa' : 'morado', { week, key: 'cuaresma-' + week });
      return set('cuaresma', `${t.weekday} de la ${ROMAN[week]} semana de Cuaresma`, RANK.PRIV_WEEKDAY, 'morado', { week });
    }
    if (date < cur.holyThursday) {
      if (is(cur.palmSunday)) return set('semana-santa', 'Domingo de Ramos en la Pasión del Señor', RANK.P2, 'rojo', { key: 'ramos' });
      return set('semana-santa', `${t.weekday} Santo`, RANK.P2, 'morado');
    }
    if (date < cur.easter) {
      if (is(cur.holyThursday)) return set('triduo', 'Jueves Santo — Misa vespertina de la Cena del Señor', RANK.TRIDUUM, 'blanco', { key: 'jueves-santo' });
      if (is(cur.goodFriday)) return set('triduo', 'Viernes Santo de la Pasión del Señor', RANK.TRIDUUM, 'rojo', { key: 'viernes-santo' });
      return set('triduo', 'Sábado Santo — Vigilia Pascual en la Noche Santa', RANK.TRIDUUM, 'blanco', { key: 'vigilia' });
    }
    if (date <= cur.pentecost) {
      const week = diffDays(sundayOnOrBefore(date), cur.easter) / 7 + 1;
      if (is(cur.easter)) return set('pascua', 'Domingo de Pascua de la Resurrección del Señor', RANK.TRIDUUM, 'blanco', { key: 'pascua' });
      if (week === 1) return set('pascua', `${t.weekday} de la Octava de Pascua`, RANK.P2, 'blanco', { octave: true });
      if (is(cur.ascension)) return set('pascua', 'Ascensión del Señor', RANK.P2, 'blanco', { key: 'ascension' });
      if (is(cur.pentecost)) return set('pascua', 'Domingo de Pentecostés', RANK.P2, 'rojo', { key: 'pentecostes' });
      if (t.isSunday) return set('pascua', week === 2 ? 'II Domingo de Pascua (de la Divina Misericordia)' : `${ROMAN[week]} Domingo de Pascua`, RANK.P2, 'blanco', { week, key: 'pascua-' + week });
      return set('pascua', `${t.weekday} de la ${ROMAN[week]} semana de Pascua`, RANK.WEEKDAY, 'blanco', { week });
    }
    // Tiempo Ordinario después de Pentecostés
    if (is(cur.trinity)) return set('ordinario', 'Santísima Trinidad', RANK.SOL, 'blanco', { key: 'trinidad', week: 34 - diffDays(cur.christKing, date) / 7 });
    if (is(cur.corpus)) return set('ordinario', 'Santísimo Cuerpo y Sangre de Cristo', RANK.SOL, 'blanco', { key: 'corpus' });
    if (is(cur.sacredHeart)) return set('ordinario', 'Sagrado Corazón de Jesús', RANK.SOL, 'blanco', { key: 'sagrado-corazon' });
    if (is(cur.christKing)) return set('ordinario', 'Nuestro Señor Jesucristo, Rey del Universo', RANK.SOL, 'blanco', { key: 'cristo-rey', week: 34 });
    const week = 34 - diffDays(cur.christKing, sundayOnOrBefore(date)) / 7;
    return ordinary(t, week);
  }

  function ordinary(t, week) {
    Object.assign(t, { season: 'ordinario', week, color: 'verde' });
    if (t.isSunday) { t.name = `${ROMAN[week]} Domingo del Tiempo Ordinario`; t.rank = RANK.SUNDAY; t.key = 'ordinario-' + week; }
    else { t.name = `${t.weekday} de la ${ROMAN[week]} semana del Tiempo Ordinario`; t.rank = RANK.WEEKDAY; }
    return t;
  }

  const yearCache = new Map();

  /**
   * Calcula todos los días de un año civil, aplicando precedencias y traslados.
   * custom: celebraciones añadidas por el usuario [{m,d,name,r,color,type,region}]
   */
  function computeYear(y, opt, custom) {
    const cacheKey = y + JSON.stringify(opt || {}) + JSON.stringify(custom || []);
    if (yearCache.has(cacheKey)) return yearCache.get(cacheKey);
    const o = Object.assign({}, DEFAULT_OPTIONS, opt || {});
    const days = new Map();
    for (let d = D(y, 1, 1); d.getUTCFullYear() === y; d = add(d, 1)) {
      const t = temporal(d, o);
      days.set(key(d), { temporal: t, winner: { name: t.name, rank: t.rank, color: t.color, kind: 'temporal', key: t.key }, optional: [], commemorations: [], notes: [] });
    }
    const mv = movable(y, o);
    // Memorias móviles
    const entries = [];
    const pushEntry = (date, c) => entries.push(Object.assign({ date }, c));
    pushEntry(mv.maryMotherChurch, { name: 'Bienaventurada Virgen María, Madre de la Iglesia', r: 'M', color: 'blanco', type: 'mariana', region: 'universal' });
    pushEntry(mv.immaculateHeart, { name: 'Inmaculado Corazón de la Virgen María', r: 'M', color: 'blanco', type: 'mariana', region: 'universal' });
    const properByDate = new Map();
    const proper = (o.ecuador === false ? [] : ECUADOR).concat(custom || []);
    proper.forEach((c) => properByDate.set(c.m + '-' + c.d, c));
    SANCTORAL.forEach((c) => {
      const p = properByDate.get(c.m + '-' + c.d);
      if (p && p.replaces !== false && c.r !== 'S' && c.r !== 'D') return; // el propio reemplaza memorias/fiestas
      pushEntry(D(y, c.m, c.d), c);
    });
    proper.forEach((c) => pushEntry(D(y, c.m, c.d), Object.assign({ proper: true }, c)));
    // Solemnidades primero (pueden trasladarse), luego el resto
    entries.sort((a, b) => rankOfSanctoral(a.r, a.proper, a.type) - rankOfSanctoral(b.r, b.proper, b.type));

    entries.forEach((c) => {
      let k = key(c.date);
      let day = days.get(k);
      if (!day) return;
      const rank = rankOfSanctoral(c.r, c.proper, c.type);
      const cel = { name: c.name, rank, color: c.color, kind: 'santoral', type: c.type, rankLabel: c.r === 'D' ? 'Conmemoración' : RANK_LABEL[c.r], note: c.note, verificar: !!c.verificar, region: c.region };
      if (rank < day.winner.rank) {
        if (c.r === 'm') day.optional.push(cel);
        else day.winner = cel;
        return;
      }
      if (c.r === 'S') {
        // Traslado de solemnidades impedidas
        let target;
        if (c.m === 3 && c.d === 19 && day.temporal.season === 'semana-santa') {
          target = add(mv.palmSunday, -1);
        } else if (c.m === 3 && c.d === 25 && ['semana-santa', 'triduo'].includes(day.temporal.season) || (c.m === 3 && c.d === 25 && day.temporal.octave)) {
          target = add(mv.divineMercy, 1);
        } else {
          target = add(c.date, 1);
          while (days.get(key(target)) && days.get(key(target)).winner.rank <= RANK.FEAST_PROPER) target = add(target, 1);
        }
        const td = days.get(key(target));
        if (td) { td.winner = cel; cel.transferred = true; cel.name += ' (trasladada)'; }
        return;
      }
      if (c.r === 'M' || c.r === 'm') {
        // En días privilegiados (Cuaresma, 17-24 dic, octava de Navidad) se hace conmemoración
        if (day.winner.kind === 'temporal' && day.winner.rank === RANK.PRIV_WEEKDAY) day.commemorations.push(cel);
      }
      // Fiestas impedidas por un domingo o solemnidad se omiten ese año.
    });
    // Sábado de Santa María: memoria libre en sábados del Tiempo Ordinario sin memoria obligatoria
    days.forEach((day) => {
      const t = day.temporal;
      if (dow(t.date) === 6 && t.season === 'ordinario' && day.winner.kind === 'temporal') {
        day.optional.push({ name: 'Santa María en sábado', rank: RANK.OPTIONAL, color: 'blanco', kind: 'santoral', type: 'mariana', rankLabel: 'Memoria libre' });
      }
    });
    yearCache.set(cacheKey, days);
    return days;
  }

  function seasonRankLabel(w, t) {
    if (w.kind === 'santoral') return w.rankLabel;
    if (['navidad', 'epifania', 'ascension', 'pentecostes', 'pascua'].includes(w.key) || w.rank === RANK.SOL) return 'Solemnidad';
    if (w.rank === RANK.TRIDUUM) return 'Triduo Pascual';
    if (w.rank === RANK.P2) return dow(t.date) === 0 ? 'Domingo' : 'Celebración principal';
    if (w.rank === RANK.FEAST_LORD) return 'Fiesta del Señor';
    if (w.rank === RANK.SUNDAY) return 'Domingo';
    if (w.rank === RANK.PRIV_WEEKDAY) return 'Feria privilegiada';
    return 'Feria';
  }

  /** Información completa de un día. date: 'AAAA-MM-DD' o Date (fecha local). */
  function getDay(date, opt, custom) {
    const d = typeof date === 'string' ? fromKey(date) : D(date.getFullYear(), date.getMonth() + 1, date.getDate());
    const day = computeYear(d.getUTCFullYear(), opt, custom).get(key(d));
    const t = day.temporal;
    const w = day.winner;
    let color = w.color;
    if (w.kind === 'santoral' && w.rank >= RANK.MEMORIAL && t.season === 'cuaresma') color = t.color;
    return {
      date: key(d), weekday: t.weekday, season: t.season, seasonName: SEASONS[t.season].name,
      week: t.week, celebration: w.name, rankLabel: seasonRankLabel(w, t), color,
      kind: w.kind, type: w.type || (w.kind === 'temporal' ? 'temporal' : ''), key: w.key || t.key || null,
      verificar: !!w.verificar, note: w.note || '', transferred: !!w.transferred,
      temporalName: t.name, optional: day.optional, commemorations: day.commemorations,
      cycle: t.cycle, ferialYear: t.ferialYear, litYear: t.litYear, isSunday: t.isSunday,
    };
  }

  /** Domingo siguiente (o el mismo día si ya es domingo). */
  function nextSunday(date) {
    const d = typeof date === 'string' ? fromKey(date) : D(date.getFullYear(), date.getMonth() + 1, date.getDate());
    return key(add(d, (7 - dow(d)) % 7));
  }

  /** URL de lecturas según plantilla configurable. */
  function readingsUrl(template, dateKey) {
    const [yyyy, mm, dd] = dateKey.split('-');
    return template.replace(/\{yyyy\}/g, yyyy).replace(/\{mm\}/g, mm).replace(/\{dd\}/g, dd).replace(/\{yy\}/g, yyyy.slice(2));
  }

  const LitCal = { easter, advent1, movable, temporal, computeYear, getDay, nextSunday, readingsUrl, key, fromKey, SANCTORAL, ECUADOR, SEASONS, RANK };
  if (typeof module !== 'undefined' && module.exports) module.exports = LitCal;
  else root.LitCal = LitCal;
})(typeof self !== 'undefined' ? self : this);
