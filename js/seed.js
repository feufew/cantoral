/*
 * seed.js — Biblioteca inicial.
 * SOLO contiene:
 *  (a) textos del Ordinario de la Misa y aclamaciones/respuestas litúrgicas en español,
 *  (b) cantos tradicionales en español de dominio público, y
 *  (c) traducciones propias del Cantoral de antífonas latinas de dominio público.
 * Todo en español.
 * Los ACORDES son una armonización sugerida propia de esta aplicación (no la de ninguna
 * edición publicada) y pueden editarse. No se incluyen cantos con derechos de autor.
 */
(function (root) {
  'use strict';
  const PD = 'dominio-publico';
  const LIT = 'texto-liturgico';
  const ARM = 'Acordes: armonización sugerida por el Cantoral (editable).';
  const LIT_NOTE = 'Texto del Ordinario de la Misa (Misal Romano, edición en español). Verifique la redacción con el Misal aprobado por su Conferencia Episcopal. ' + ARM;

  const SEED = [
    {
      title: 'Señor, ten piedad', author: 'Ordinario de la Misa', composer: 'Melodía libre',
      tiempos: ['ordinario', 'adviento', 'cuaresma', 'navidad', 'pascua'], momentos: ['acto-penitencial', 'kyrie'],
      key: 'Em', timeSignature: '4/4', bpm: 66, rhythm: 'Balada lenta', capo: 0, instruments: ['guitarra', 'piano', 'órgano'],
      tags: ['ordinario de la misa', 'penitencial'], source: LIT, notes: LIT_NOTE,
      lyrics: `{c: Solista / Asamblea}
[Em]Señor, ten pie[C]dad. [D]Señor, ten pie[Em]dad.
[G]Cristo, ten pie[D]dad. [C]Cristo, ten pie[B7]dad.
[Em]Señor, ten pie[C]dad. [D]Señor, ten pie[Em]dad.`,
    },
    {
      title: 'Gloria a Dios en el cielo', author: 'Ordinario de la Misa', composer: 'Melodía libre',
      tiempos: ['ordinario', 'navidad', 'pascua', 'solemnidades', 'fiestas', 'pentecostes'], momentos: ['gloria'],
      key: 'G', timeSignature: '4/4', bpm: 96, rhythm: 'Alegre', capo: 0, instruments: ['guitarra', 'piano'],
      tags: ['ordinario de la misa', 'alabanza'], source: LIT, notes: LIT_NOTE + ' No se canta en Adviento ni en Cuaresma (salvo solemnidades y fiestas).',
      lyrics: `[G]Gloria a Dios en el [D]cielo,
y en la [C]tierra paz a los [G]hombres que ama el [D]Señor.
[G]Por tu inmensa [C]gloria te ala[G]bamos,
te bende[Em]cimos, te ado[C]ramos,
te glorifi[G]camos, te damos [D]gracias,
Señor [G]Dios, Rey ce[C]lestial,
Dios [G]Padre todopo[D]deroso.
[G]Señor, Hijo [C]único, Jesu[D]cristo.
Señor [G]Dios, Cordero de [C]Dios, Hijo del [D]Padre;
[Em]tú que quitas el pe[C]cado del mundo,
[G]ten piedad de no[D]sotros;
[Em]tú que quitas el pe[C]cado del mundo,
a[G]tiende nuestra [D]súplica;
[Em]tú que estás sentado a la de[C]recha del Padre,
[G]ten piedad de no[D]sotros;
porque [G]solo tú eres [C]Santo,
[G]solo tú Se[D]ñor, [Em]solo tú Al[C]tísimo, Jesu[D]cristo,
con el Es[G]píritu [C]Santo
en la [G]gloria de Dios [D]Padre. [G]A[C]mén. [G]`,
    },
    {
      title: 'Santo', author: 'Ordinario de la Misa', composer: 'Melodía libre',
      tiempos: ['ordinario', 'adviento', 'navidad', 'cuaresma', 'pascua'], momentos: ['santo'],
      key: 'D', timeSignature: '4/4', bpm: 90, rhythm: 'Marcha moderada', capo: 2, instruments: ['guitarra', 'piano', 'órgano'],
      tags: ['ordinario de la misa', 'plegaria eucarística'], source: LIT, notes: LIT_NOTE,
      lyrics: `[D]Santo, [G]Santo, [A]Santo es el Se[D]ñor,
[Bm]Dios del Uni[G]verso. [A]
[D]Llenos están el [G]cielo y la [A]tierra de tu [D]gloria.
[G]Hosanna en el [A]cielo. [D]
[D]Bendito el que [G]viene en [A]nombre del Se[D]ñor.
[G]Hosanna en el [A]cielo. [D]`,
    },
    {
      title: 'Anunciamos tu muerte (aclamación memorial)', author: 'Ordinario de la Misa', composer: 'Melodía libre',
      tiempos: ['ordinario', 'adviento', 'navidad', 'cuaresma', 'pascua'], momentos: ['aclamacion-memorial'],
      key: 'D', timeSignature: '4/4', bpm: 84, rhythm: 'Moderado', capo: 0, instruments: ['guitarra', 'piano'],
      tags: ['ordinario de la misa', 'plegaria eucarística'], source: LIT, notes: LIT_NOTE,
      lyrics: `[D]Anunciamos tu [G]muerte,
pro[A]clamamos tu resurrec[D]ción.
[Bm]¡Ven, Se[G]ñor [A]Je[D]sús!`,
    },
    {
      title: 'Padre nuestro', author: 'Oración del Señor (Mt 6,9-13) — Ordinario de la Misa', composer: 'Melodía libre',
      tiempos: ['ordinario', 'adviento', 'navidad', 'cuaresma', 'pascua'], momentos: ['padre-nuestro'],
      key: 'C', timeSignature: '4/4', bpm: 72, rhythm: 'Lento', capo: 0, instruments: ['guitarra', 'piano'],
      tags: ['ordinario de la misa', 'rito de comunión', 'oración'], source: LIT, notes: LIT_NOTE,
      lyrics: `[C]Padre nuestro, que es[Am]tás en el cielo,
[F]santificado sea tu [G]Nombre;
[C]venga a nosotros tu [Am]reino;
[F]hágase tu voluntad en la [G]tierra como en el [C]cielo.
[Am]Danos hoy nuestro [Em]pan de cada día;
[F]perdona nuestras o[C]fensas,
[Dm]como también nosotros perdonamos
a los que nos o[G]fenden;
[C]no nos dejes caer en la [Am]tentación,
[F]y líbranos del [G]mal. [C]

{c: Doxología (después del embolismo)}
[F]Tuyo es el [G]reino, [Em]tuyo el [Am]poder
y la [Dm]gloria, por [G]siempre, Se[C]ñor.`,
    },
    {
      title: 'Cordero de Dios', author: 'Ordinario de la Misa', composer: 'Melodía libre',
      tiempos: ['ordinario', 'adviento', 'navidad', 'cuaresma', 'pascua'], momentos: ['cordero'],
      key: 'Am', timeSignature: '3/4', bpm: 72, rhythm: 'Vals lento', capo: 0, instruments: ['guitarra', 'piano'],
      tags: ['ordinario de la misa', 'rito de comunión', 'paz'], source: LIT, notes: LIT_NOTE,
      lyrics: `[Am]Cordero de [Dm]Dios,
que [G]quitas el pe[C]cado del [E7]mundo,
[Am]ten piedad de no[Dm]sotros. [E7] [Am]

[Am]Cordero de [Dm]Dios,
que [G]quitas el pe[C]cado del [E7]mundo,
[Am]ten piedad de no[Dm]sotros. [E7] [Am]

[Am]Cordero de [Dm]Dios,
que [G]quitas el pe[C]cado del [E7]mundo,
[F]danos [G]la [C]paz. [E7] [A]`,
    },
    {
      title: 'Cada vez que comemos de este pan (aclamación memorial)', author: 'Ordinario de la Misa (cf. 1 Co 11,26)', composer: 'Melodía libre',
      tiempos: ['ordinario', 'adviento', 'navidad', 'cuaresma', 'pascua'], momentos: ['aclamacion-memorial'],
      key: 'G', timeSignature: '4/4', bpm: 80, rhythm: 'Moderado', capo: 0, instruments: ['guitarra', 'piano'],
      tags: ['ordinario de la misa', 'plegaria eucarística'], source: LIT, notes: LIT_NOTE,
      lyrics: `[G]Cada vez que comemos de este [C]pan
y bebemos de este [D]cáliz,
anunciamos tu [Em]muerte, Se[C]ñor,
[D]hasta que [G]vuelvas.`,
    },
    {
      title: 'Sálvanos, Salvador del mundo (aclamación memorial)', author: 'Ordinario de la Misa', composer: 'Melodía libre',
      tiempos: ['ordinario', 'cuaresma', 'semana-santa', 'pascua'], momentos: ['aclamacion-memorial'],
      key: 'Am', timeSignature: '4/4', bpm: 76, rhythm: 'Moderado', capo: 0, instruments: ['guitarra', 'piano'],
      tags: ['ordinario de la misa', 'plegaria eucarística'], source: LIT, notes: LIT_NOTE,
      lyrics: `[Am]Sálvanos, Salvador del [F]mundo,
que nos has li[G]berado
por tu [C]cruz y resurrec[E7]ción. [Am]`,
    },
    {
      title: 'Aleluya (aclamación al Evangelio)', author: 'Aclamación litúrgica', composer: 'Melodía libre',
      tiempos: ['ordinario', 'adviento', 'navidad', 'pascua', 'pentecostes', 'solemnidades', 'fiestas'], momentos: ['aleluya', 'aclamacion-evangelio'],
      key: 'D', timeSignature: '4/4', bpm: 96, rhythm: 'Alegre', capo: 0, instruments: ['guitarra', 'piano'],
      tags: ['aclamación', 'evangelio'], source: LIT, notes: 'El versículo cambia cada día: tómelo del Leccionario. No se canta en Cuaresma. ' + ARM,
      lyrics: `{soc: Aleluya}
[D]Aleluya, [G]aleluya, [A]aleluya, [D]aleluya.
[Bm]Aleluya, [G]aleluya, [A]ale[D]luya.
{eoc}
{c: El salmista canta el versículo del día y se repite el Aleluya.}`,
    },
    {
      title: 'Honor y gloria a ti, Señor Jesús (aclamación de Cuaresma)', author: 'Aclamación litúrgica de Cuaresma', composer: 'Melodía libre',
      tiempos: ['cuaresma', 'semana-santa'], momentos: ['aclamacion-evangelio'],
      key: 'Dm', timeSignature: '4/4', bpm: 72, rhythm: 'Solemne', capo: 0, instruments: ['guitarra', 'piano', 'órgano'],
      tags: ['aclamación', 'evangelio', 'cuaresma'], source: LIT, notes: 'Sustituye al Aleluya en Cuaresma. El versículo se toma del Leccionario. Verifique la fórmula con el Leccionario de su país. ' + ARM,
      lyrics: `[Dm]Honor y [Bb]gloria a [C]ti,
[F]Señor [Gm]Je[A]sús. [Dm]
{c: El salmista canta el versículo del día y se repite la aclamación.}`,
    },
    {
      title: 'Santo Dios (Trisagio del Viernes Santo)', author: 'Improperios, Liturgia del Viernes Santo', composer: 'Melodía libre',
      tiempos: ['triduo'], celebraciones: ['Viernes Santo de la Pasión del Señor'], momentos: ['otros', 'meditacion'],
      key: 'Em', timeSignature: 'Libre', bpm: 60, rhythm: 'Lento', capo: 0, instruments: ['voz', 'órgano', 'guitarra'],
      tags: ['adoración de la cruz', 'viernes santo'], source: LIT, notes: 'Respuesta de los Improperios durante la adoración de la Cruz. Verifique la redacción con el Misal. ' + ARM,
      lyrics: `[Em]Santo [D]Dios, [Em]Santo [B7]fuerte,
[C]Santo in[D]mortal,
[Am]ten piedad de no[B7]so[Em]tros.`,
    },
    {
      title: 'Cristo se hizo obediente', author: 'Antífona sobre Flp 2,8-9 (traducción del Cantoral)', composer: 'Melodía libre',
      tiempos: ['semana-santa', 'triduo', 'cuaresma'], celebraciones: ['Domingo de Ramos en la Pasión del Señor', 'Jueves Santo — Misa vespertina de la Cena del Señor'], momentos: ['meditacion', 'entrada', 'otros'],
      key: 'Am', timeSignature: 'Libre', bpm: 60, rhythm: 'Solemne', capo: 0, instruments: ['voz', 'órgano', 'guitarra'],
      tags: ['pasión', 'semana santa'], source: PD, notes: 'Texto bíblico (Flp 2,8-9) tradicional en la Semana Santa; traducción hecha para el Cantoral. ' + ARM,
      lyrics: `[Am]Cristo se hizo por no[G]sotros o[Am]bediente
[F]hasta la [C]muerte,
[Dm]y una muerte de [E]cruz.
[Am]Por eso Dios lo e[G]xaltó
y le [F]dio el Nombre
que está sobre [Dm]todo [E]nom[Am]bre.`,
    },
    {
      title: 'Perdón, oh Dios mío', author: 'Tradicional (anónimo)', composer: 'Melodía tradicional',
      tiempos: ['cuaresma', 'semana-santa'], celebraciones: ['Miércoles de Ceniza'], momentos: ['acto-penitencial', 'meditacion', 'entrada'],
      key: 'Dm', timeSignature: '3/4', bpm: 66, rhythm: 'Lento', capo: 0, instruments: ['guitarra', 'órgano', 'voz'],
      tags: ['penitencial', 'perdón', 'tradicional'], source: PD, notes: 'Canto penitencial tradicional de autor desconocido. Las estrofas varían según la región; agregue las de su comunidad. ' + ARM,
      lyrics: `{soc: Coro}
[Dm]Perdón, oh Dios [A7]mío,
per[Dm]dón e indul[A7]gencia,
per[Dm]dón y cle[Gm]mencia,
per[A7]dón y pie[Dm]dad.
{eoc}

[F]Pequé, ya mi [C]alma
su [Dm]culpa con[A7]fiesa;
mil [Dm]veces me [Gm]pesa
de [A7]tanta mal[Dm]dad.`,
    },
    {
      title: 'Perdona a tu pueblo, Señor', author: 'Tradicional (anónimo), cf. Jl 2,17', composer: 'Melodía tradicional',
      tiempos: ['cuaresma'], celebraciones: ['Miércoles de Ceniza'], momentos: ['acto-penitencial', 'meditacion'],
      key: 'Am', timeSignature: '4/4', bpm: 66, rhythm: 'Lento', capo: 0, instruments: ['guitarra', 'órgano', 'voz'],
      tags: ['penitencial', 'perdón', 'tradicional'], source: PD, notes: 'Canto tradicional basado en Joel 2,17. Las estrofas varían según la región. ' + ARM,
      lyrics: `{soc: Coro}
[Am]Perdona a tu pueblo, Se[E7]ñor,
perdona a tu [Am]pueblo,
per[Dm]dónale, Se[E7]ñor. [Am]
{eoc}

[C]No estés eterna[G]mente enojado,
[Dm]no estés eterna[E7]mente enojado,
per[Am]dónale, Se[E7]ñor. [Am]`,
    },
    {
      title: 'Cielos, destilad el rocío', author: 'Antífona sobre Is 45,8 (traducción del Cantoral)', composer: 'Melodía libre',
      tiempos: ['adviento'], momentos: ['entrada', 'meditacion'],
      key: 'Dm', timeSignature: 'Libre', bpm: 60, rhythm: 'Lento', capo: 0, instruments: ['voz', 'órgano', 'guitarra'],
      tags: ['adviento', 'esperanza', 'antífona'], source: PD, notes: 'Antífona de entrada del IV Domingo de Adviento (Is 45,8), tradicionalmente "Rorate caeli"; traducción hecha para el Cantoral. ' + ARM,
      lyrics: `{soc: Antífona}
[Dm]Cielos, destilad el ro[C]cío;
[F]nubes, derra[C]mad al [Dm]Justo.
[Bb]Ábrase la [F]tierra
[Gm]y brote el Sal[A7]va[Dm]dor.
{eoc}`,
    },
    {
      title: 'Noche de paz', author: 'Joseph Mohr (1816); versión española atribuida a Federico Fliedner (s. XIX)', composer: 'Franz Xaver Gruber (1818)',
      tiempos: ['navidad'], celebraciones: ['Natividad del Señor'], momentos: ['comunion', 'accion-gracias', 'salida'],
      key: 'C', timeSignature: '6/8', bpm: 60, rhythm: 'Arrullo', capo: 0, instruments: ['guitarra', 'piano', 'órgano'],
      tags: ['villancico', 'navidad'], source: PD, notes: 'Obra de dominio público. Existen varias versiones españolas; esta es la de uso tradicional. ' + ARM,
      lyrics: `[C]Noche de paz, noche de amor,
[G7]todo duerme en derre[C]dor.
[F]Entre los astros que es[C]parcen su luz,
[F]bella anunciando al ni[C]ñito Jesús,
[G7]brilla la estrella de [C]paz,
[C]brilla la [G7]estrella de [C]paz.

[C]Noche de paz, noche de amor,
[G7]oye humilde el fiel pas[C]tor
[F]coros celestes que a[C]nuncian salud,
[F]gracias y glorias en [C]gran plenitud,
[G7]por nuestro buen Reden[C]tor,
[C]por nuestro [G7]buen Reden[C]tor.

[C]Noche de paz, noche de amor,
[G7]ved qué bello resplan[C]dor
[F]luce en el rostro del [C]niño Jesús,
[F]en el pesebre, del [C]mundo la luz,
[G7]astro de eterno ful[C]gor,
[C]astro de e[G7]terno ful[C]gor.`,
    },
    {
      title: 'Cantemos al Amor de los amores', author: 'Restituto del Valle Ruiz (1911)', composer: 'Juan Ignacio Busca de Sagastizábal',
      tiempos: ['ordinario', 'solemnidades'], celebraciones: ['Santísimo Cuerpo y Sangre de Cristo'], momentos: ['entrada', 'adoracion', 'exposicion', 'salida'],
      key: 'D', timeSignature: '4/4', bpm: 92, rhythm: 'Himno / marcha', capo: 0, instruments: ['órgano', 'piano', 'guitarra'],
      tags: ['eucaristía', 'corpus christi', 'himno', 'tradicional'], source: PD, notes: 'Himno eucarístico del Congreso Eucarístico de Madrid (1911). La letra es de dominio público. Verifique las estrofas con su cantoral. ' + ARM,
      lyrics: `[D]Cantemos al Amor de los a[A]mores,
can[A7]temos al Se[D]ñor.
¡Dios está a[G]quí! Venid, ado[D]radores,
a[Em]doremos a [A]Cristo Reden[D]tor.
{soc: Coro}
[D]¡Gloria a Cristo Je[G]sús!
[A]Cielos y tierra, bende[D]cid al Señor.
¡Honor y [G]gloria a Ti, Rey de la [D]gloria!
¡A[Em]mor por siempre a [A]Ti, Dios del a[D]mor!
{eoc}

[D]Unamos nuestra voz a los can[A]tares
del [A7]coro celes[D]tial.
¡Dios está a[G]quí! Al Dios de los al[D]tares
ala[Em]bemos con [A]gozo angeli[D]cal.`,
    },
    {
      title: 'Bendito, bendito', author: 'Tradicional (anónimo)', composer: 'Melodía tradicional',
      tiempos: ['ordinario', 'solemnidades'], celebraciones: ['Santísimo Cuerpo y Sangre de Cristo'], momentos: ['adoracion', 'exposicion', 'comunion', 'accion-gracias'],
      key: 'G', timeSignature: '3/4', bpm: 100, rhythm: 'Vals', capo: 0, instruments: ['guitarra', 'piano'],
      tags: ['eucaristía', 'adoración', 'tradicional'], source: PD, notes: 'Canto eucarístico tradicional de América Latina, de autor desconocido. Las estrofas varían según la región. ' + ARM,
      lyrics: `{soc: Coro}
[G]Bendito, bendito, bendito sea [D]Dios,
los ángeles cantan y alaban a [G]Dios.
[G]Bendito, bendito, bendito sea [D]Dios,
los ángeles cantan y alaban a [G]Dios.
{eoc}

[G]Yo creo, Dios mío, que estás en el al[D]tar,
oculto en la hostia, te vengo a ado[G]rar.

[G]Adoro en la hostia el cuerpo de Je[D]sús,
su sangre preciosa que dio por mí en la [G]cruz.`,
    },
    {
      title: 'Oh buen Jesús, yo creo firmemente', author: 'Tradicional (anónimo)', composer: 'Melodía tradicional',
      tiempos: ['ordinario', 'solemnidades'], momentos: ['comunion', 'accion-gracias', 'adoracion'],
      key: 'F', timeSignature: '4/4', bpm: 72, rhythm: 'Himno lento', capo: 0, instruments: ['órgano', 'piano', 'guitarra'],
      tags: ['eucaristía', 'comunión', 'tradicional'], source: PD, notes: 'Himno eucarístico tradicional en español. Solo se incluye la estrofa inicial; agregue las demás según su cantoral. ' + ARM,
      lyrics: `[F]Oh buen Jesús, yo [C]creo firme[F]mente
que por mi [Bb]bien es[F]tás en el al[C]tar,
que das tu [F]cuerpo y [Bb]sangre junta[F]mente
al alma [Gm]fiel en [C]celestial man[F]jar.`,
    },
    {
      title: 'Envía tu Espíritu, Señor (Salmo 103)', author: 'Respuesta del Salmo 103 (104) — Leccionario', composer: 'Melodía libre',
      tiempos: ['pentecostes', 'pascua'], celebraciones: ['Domingo de Pentecostés'], momentos: ['salmo', 'confirmacion'],
      key: 'G', timeSignature: '4/4', bpm: 80, rhythm: 'Moderado', capo: 0, instruments: ['guitarra', 'piano'],
      tags: ['salmo', 'espíritu santo', 'pentecostés'], source: LIT, notes: 'Solo la respuesta; las estrofas del salmo se leen o cantan del Leccionario de su país, cuya redacción puede variar. ' + ARM,
      lyrics: `{soc: Respuesta}
[G]Envía tu Es[C]píritu, Se[D]ñor,
y re[Em]puebla la [C]faz de la [D]tie[G]rra.
{eoc}
{c: Estrofas: Leccionario del día.}`,
    },
    {
      title: 'Este es el día en que actuó el Señor (Salmo 117)', author: 'Respuesta del Salmo 117 (118) — Leccionario', composer: 'Melodía libre',
      tiempos: ['pascua'], celebraciones: ['Domingo de Pascua de la Resurrección del Señor'], momentos: ['salmo'],
      key: 'D', timeSignature: '4/4', bpm: 90, rhythm: 'Alegre', capo: 0, instruments: ['guitarra', 'piano'],
      tags: ['salmo', 'resurrección', 'pascua'], source: LIT, notes: 'Solo la respuesta; las estrofas se toman del Leccionario de su país, cuya redacción puede variar. ' + ARM,
      lyrics: `{soc: Respuesta}
[D]Este es el [G]día en que ac[A]tuó el Se[D]ñor:
sea nuestra a[Bm]legría y [G]nuestro [A]go[D]zo.
{eoc}
{c: Estrofas: Leccionario del día.}`,
    },
    {
      title: 'El Señor es mi pastor (Salmo 22)', author: 'Respuesta del Salmo 22 (23) — Leccionario', composer: 'Melodía libre',
      tiempos: ['ordinario', 'cuaresma', 'pascua', 'sacramentos'], momentos: ['salmo', 'comunion', 'exequias'],
      key: 'C', timeSignature: '3/4', bpm: 80, rhythm: 'Vals lento', capo: 0, instruments: ['guitarra', 'piano'],
      tags: ['salmo', 'confianza', 'buen pastor'], source: LIT, notes: 'Solo la respuesta; las estrofas se toman del Leccionario de su país, cuya redacción puede variar. ' + ARM,
      lyrics: `{soc: Respuesta}
[C]El Señor es mi pas[G]tor,
[F]nada me [G]fal[C]ta.
{eoc}
{c: Estrofas: Leccionario del día.}`,
    },
    {
      title: 'Donde hay caridad y amor', author: 'Antífona "Ubi caritas" (traducción del Cantoral)', composer: 'Melodía libre',
      tiempos: ['triduo', 'ordinario'], celebraciones: ['Jueves Santo — Misa vespertina de la Cena del Señor'], momentos: ['ofertorio', 'comunion', 'matrimonio'],
      key: 'D', timeSignature: '4/4', bpm: 72, rhythm: 'Lento', capo: 0, instruments: ['guitarra', 'piano', 'órgano'],
      tags: ['caridad', 'jueves santo', 'lavatorio de pies'], source: PD, notes: 'Traducción hecha para el Cantoral de la antífona latina tradicional (dominio público) del Jueves Santo. ' + ARM,
      lyrics: `{soc: Antífona}
[D]Donde hay cari[G]dad y a[D]mor,
[Bm]allí es[Em]tá [A]Dios.
{eoc}

[D]Nos ha reunido en [G]uno el amor de [A]Cristo.
[D]Alegrémonos y go[G]cémonos en [A]él.
[Bm]Temamos y a[G]memos al Dios [A]vivo,
[G]y amémonos con un co[A]razón sin[D]cero.`,
    },
    {
      title: 'Dios te salve, Reina y Madre (Salve)', author: 'Oración tradicional (Salve Regina, s. XI)', composer: 'Melodía libre',
      tiempos: ['marianas', 'ordinario'], momentos: ['salida', 'accion-gracias', 'exequias'],
      key: 'G', timeSignature: '4/4', bpm: 70, rhythm: 'Lento', capo: 0, instruments: ['guitarra', 'piano', 'órgano'],
      tags: ['virgen maría', 'oración', 'tradicional'], source: PD, notes: 'Texto tradicional de la Salve en español (dominio público). ' + ARM,
      lyrics: `[G]Dios te salve, Reina y [C]Madre de miseri[D]cordia,
[G]vida, dulzura y espe[Em]ranza nuestra; Dios te [D]salve.
[G]A ti llamamos los des[C]terrados hijos de [D]Eva;
[Em]a ti suspiramos, gi[C]miendo y llorando
en este [D]valle de lágrimas.
[G]Ea, pues, Señora, abo[C]gada nuestra,
[Em]vuelve a nosotros esos tus [C]ojos misericor[D]diosos;
[G]y, después de este des[C]tierro, muéstranos a Je[D]sús,
[Em]fruto bendito de tu [C]vientre.
[G]¡Oh clemen[C]tísima, oh [G]piadosa,
oh [Em]dulce Virgen [C]Ma[D]rí[G]a!`,
    },
    {
      title: 'Dios te salve, María', author: 'Oración tradicional (Lc 1,28.42)', composer: 'Melodía libre',
      tiempos: ['marianas', 'adviento'], momentos: ['ofertorio', 'comunion', 'meditacion'],
      key: 'D', timeSignature: '4/4', bpm: 66, rhythm: 'Lento', capo: 0, instruments: ['guitarra', 'piano'],
      tags: ['virgen maría', 'oración', 'avemaría'], source: PD, notes: 'Texto tradicional del Avemaría en español (dominio público). ' + ARM,
      lyrics: `[D]Dios te salve, María, [Bm]llena eres de gracia,
[G]el Señor es con[A]tigo.
[D]Bendita tú eres entre [Bm]todas las mujeres,
[G]y bendito es el [D]fruto de tu vientre, [Em]Je[A]sús.
[D]Santa María, [Bm]Madre de Dios,
[G]ruega por nosotros peca[A]dores,
[Bm]ahora y en la [G]hora de nuestra [A]muerte. [G]A[D]mén.`,
    },
    {
      title: 'Reina del cielo, alégrate', author: 'Oración tradicional (Regina caeli, s. XII)', composer: 'Melodía libre',
      tiempos: ['pascua', 'marianas'], momentos: ['salida', 'accion-gracias'],
      key: 'G', timeSignature: '4/4', bpm: 84, rhythm: 'Alegre', capo: 0, instruments: ['guitarra', 'piano', 'órgano'],
      tags: ['virgen maría', 'pascua', 'aleluya'], source: PD, notes: 'Antífona mariana del Tiempo Pascual en español (dominio público). ' + ARM,
      lyrics: `[G]Reina del cielo, ale[D]grate, [G]ale[C]lu[G]ya.
[Em]Porque el que mereciste lle[C]var en tu seno, [D]aleluya,
[G]ha resucitado según su pa[C]labra, [G]ale[D]lu[G]ya.
[Em]Ruega al Señor por no[Am]sotros, [D]ale[C]lu[G]ya.`,
    },
    {
      title: 'Salve, salve, cantaban, María', author: 'Tradicional (anónimo)', composer: 'Melodía tradicional',
      tiempos: ['marianas'], momentos: ['entrada', 'salida', 'ofertorio'],
      key: 'D', timeSignature: '3/4', bpm: 96, rhythm: 'Vals', capo: 0, instruments: ['guitarra', 'piano'],
      tags: ['virgen maría', 'tradicional', 'inmaculada'], source: PD, notes: 'Canto mariano tradicional de autor desconocido, muy difundido en América Latina. Solo se incluye la estrofa principal; agregue las de su comunidad. ' + ARM,
      lyrics: `[D]Salve, salve, can[A]taban, María,
[A7]que más pura que [D]tú solo Dios,
y en el cielo una [G]voz repe[D]tía:
más que [A]tú solo [A7]Dios, solo [D]Dios.`,
    },
    {
      title: 'Oh María, Madre mía', author: 'Tradicional (anónimo)', composer: 'Melodía tradicional',
      tiempos: ['marianas'], momentos: ['salida', 'accion-gracias', 'ofertorio'],
      key: 'G', timeSignature: '3/4', bpm: 92, rhythm: 'Vals', capo: 0, instruments: ['guitarra', 'piano', 'órgano'],
      tags: ['virgen maría', 'tradicional'], source: PD, notes: 'Canto mariano tradicional de autor desconocido. Solo se incluye el estribillo; agregue las estrofas de su comunidad. ' + ARM,
      lyrics: `{soc: Estribillo}
[G]Oh María, Madre [D]mía,
oh con[D7]suelo del mor[G]tal,
ampa[C]radme y gui[G]adme
a la [D]patria celes[G]tial.
{eoc}`,
    },
  ];

  // Versión de la biblioteca inicial. Al subirla, la app actualiza las bibliotecas ya guardadas.
  const SEED_VERSION = 2;
  // Cantos en latín de la versión 1, retirados (solo se quitan si el usuario no los modificó).
  const RETIRED = ['Adeste fideles', 'Rorate caeli', 'Alma Redemptoris Mater', 'Attende Domine', 'Parce Domine', 'Pange lingua', 'Tantum ergo', 'O salutaris Hostia', 'Adoro te devote', 'Ubi caritas', 'Victimae paschali laudes (Secuencia de Pascua)', 'Regina caeli', 'Veni Creator Spiritus', 'Veni Sancte Spiritus (Secuencia de Pentecostés)', 'Salve Regina', 'Ave Maria', 'Señor, ten piedad (Kyrie)'];
  if (typeof module !== 'undefined' && module.exports) module.exports = { SEED, SEED_VERSION, RETIRED };
  else { root.SEED_SONGS = SEED; root.SEED_VERSION = SEED_VERSION; root.SEED_RETIRED = RETIRED; }
})(typeof self !== 'undefined' ? self : this);