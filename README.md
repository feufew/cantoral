# Cantoral Litúrgico

Cancionero católico digital en español, organizado por el año litúrgico. Tiene letras con acordes, transposición, herramientas para músicos y un calendario litúrgico calculado.

## Cómo usarlo

**Opción recomendada (con modo sin conexión):** sirva la carpeta con cualquier servidor estático y abra la dirección en el navegador:

```powershell
python -m http.server 8765
```

Luego abra `http://localhost:8765`. Desde Chrome o Edge puede **instalarla como aplicación** (icono "Instalar" en la barra de direcciones). Así funciona sin internet, porque es una PWA con *service worker*.

**Opción rápida:** abra `index.html` con doble clic. Todo funciona menos el modo sin conexión instalado.

**Publicarla en internet:** copie la carpeta tal cual a cualquier hosting estático (GitHub Pages, Netlify, Cloudflare Pages o el servidor de la parroquia). No necesita backend.

## Arquitectura (decisiones y razones)

| Decisión | Razón |
|---|---|
| **SPA en HTML/CSS/JavaScript sin dependencias ni compilación** | Funciona en PC, tablet y celular. No hay nada que instalar ni actualizar, y se mantiene con un editor de texto. No depende de librerías que dejen de existir. |
| **IndexedDB** como base de datos (`js/db.js`) | Es una base de datos real dentro del navegador. Es estructurada, persistente y soporta miles de canciones. Los datos quedan en el dispositivo del usuario, sin cuentas ni servidores, y por eso es privada. |
| **Índice de búsqueda en memoria** (texto normalizado sin tildes) | Da resultados instantáneos con miles de cantos. Unas 5.000 canciones ocupan solo unos MB. |
| **Formato ChordPro** para letra y acordes (`[G]Hoy venimos`) | Es el estándar abierto de la industria. El acorde queda pegado a la sílaba, así que la transposición y el cambio de tamaño de letra nunca desalinean nada. El importador convierte el formato tradicional de "acordes encima de la letra". |
| **Calendario calculado, no copiado** | La Pascua se obtiene con el algoritmo gregoriano. Los tiempos, semanas, ciclos A/B/C, año I/II, colores y precedencias siguen las Normas Universales del Año Litúrgico. Funciona para cualquier año. |
| **Lecturas enlazadas, no copiadas** | Los textos del Leccionario tienen derechos y varían por conferencia episcopal. La fuente es configurable. |
| **Módulos UMD** (`music.js`, `calendar.js`) | La misma lógica corre en el navegador y en Node, para las pruebas automáticas. |

### Módulos

```
index.html            Estructura y menú lateral
css/app.css           Diseño (modo claro/oscuro, colores litúrgicos, impresión)
js/music.js           Acordes, transposición, ChordPro, digitaciones de guitarra
js/calendar.js        Calendario litúrgico (Rito Romano + propio de Ecuador)
js/db.js              Base de datos IndexedDB
js/seed.js            Biblioteca inicial (dominio público / textos litúrgicos)
js/app.js             Pantallas: Hoy, Biblioteca, Tiempos, Canción, Editor,
                      Importar, Repertorios, Calendario, Impresión/PDF, Ajustes
sw.js, manifest       Instalación como app y uso sin conexión
tests/test.js         Pruebas automáticas (node tests/test.js)
```

### Modelo de datos

- **Canción:** `id, title, lyrics (ChordPro), author, composer, tiempos[], celebraciones[], momentos[], key, rhythm, timeSignature, bpm, capo, instruments[], notes, tags[], source, sourceUrl, favorite, prefs{transpose, capo}, createdAt, updatedAt`
- **Repertorio:** `id, name, date, celebration, season, type (misa|coro|temporada), notes, items[{songId, momento, transpose}]`
- **kv:** ajustes, celebraciones locales y marca de biblioteca inicial

Una misma canción puede tener varios tiempos, celebraciones y momentos.

## Funciones

- **Pantalla de cada canto (sencilla):** *Letra y acordes* (acordes alineados sobre la sílaba) o *Solo letra*; **transportador** con botones − / + por semitono y botón *Original*; y **pantalla completa**. Se conservan sufijos (m, 7, maj7, sus, dim…) y bajos (G/B), con ♯ o ♭ según el tono. La notación puede ser americana o latina (Ajustes).
- **Búsqueda instantánea.** Busca por título, fragmento de letra, tiempo, celebración, momento, tonalidad, autor/compositor, instrumento, etiqueta, fuente y favoritos. La tecla `/` lleva al buscador.
- **Repertorios.** Hay listas para misa, para coro y por tiempo litúrgico. Se reordenan arrastrando o con ↑/↓, cada canto tiene su propio tono, y el botón *Iniciar* recorre la misa canto por canto. *Repertorio del domingo* se rellena solo según el calendario, sin repetir cantos, y respeta reglas como "sin Gloria en Adviento/Cuaresma" o "sin Aleluya en Cuaresma".
- **Exportar a PDF.** Imprime con acordes, solo letra o solo índice, y desde el diálogo se elige "Guardar como PDF".
- **Calendario.** Navega por meses y años, muestra color, rango (solemnidad, fiesta, memoria), ciclo, memorias libres y conmemoraciones. Tiene enlace a las lecturas y cantos recomendados por momento.
- **Gestión.** Permite crear, editar, duplicar, eliminar y marcar favoritas. Importa .txt, ChordPro y JSON, exporta cada canción como .cho y hace respaldo completo en JSON con restauración (combinar o reemplazar).

## Usuarios, sincronización e instalación

- **Inicio de sesión sin contraseña.** Hay dos usuarios:
  - **erwin** es el único que puede agregar, editar y borrar cantos, repertorios y celebraciones.
  - **coro** solo puede ver, transportar, usar la pantalla completa y exportar a PDF.
- **Sincronización con GitHub (recomendada).** La app se publica con GitHub Pages y los cantos se guardan en `data/cantoral.json` del mismo repositorio.
  - Todos leen ese archivo público.
  - Solo los dispositivos de Erwin pueden escribirlo, con un token de GitHub (permiso *Contents: read and write* sobre ese repositorio) que se guarda en Ajustes.
  - Cada guardado lee el archivo, mezcla los cambios por elemento y lo vuelve a escribir. Si dos dispositivos guardan a la vez, reintenta; las marcas de tiempo siempre van en aumento.
  - El coro consulta cada 90 segundos y al abrir la app. Los cambios le llegan en 1 a 5 minutos, por la caché de GitHub.
- **Documentos de Word** (sección *Documentos*):
  - Erwin sube archivos `.docx` clasificados por tiempo litúrgico.
  - Con GitHub, cada archivo se guarda en `data/docs/<id>-<fecha>.docx` y sus datos en `data/cantoral.json`. Las rutas nunca se reutilizan, así que la caché no sirve versiones viejas; al reemplazar o borrar un documento, el archivo anterior se elimina.
  - Con Supabase, el archivo viaja dentro del propio elemento, en base64.
  - `js/docx.js` muestra el documento dentro de la app sin librerías: descomprime el ZIP con `DecompressionStream` y convierte `word/document.xml` a HTML, escapando todo el texto. Conserva títulos, negrita, cursiva, subrayado, colores, alineación, tabulaciones y espacios (acordes), viñetas y tablas. No muestra imágenes, encabezados ni pies de página.
  - Cada dispositivo guarda una copia del documento para leerlo sin conexión.
- **Alternativa: Supabase.** Usa `supabase/setup.sql` y una clave de edición que valida la base de datos. Es más rápida (unos 20 segundos). El código está en `js/sync.js`: las dos opciones comparten la misma interfaz.
- **Instalación.** La app es instalable en PC, Android e iPhone. El logo está en `icon.svg` y `icons/`.
- **Pasos de configuración:** ver **[GUIA-CONFIGURACION.md](GUIA-CONFIGURACION.md)**.
## Calendario: Ecuador y fuentes

- Por defecto, la **Epifanía**, la **Ascensión** y el **Corpus Christi** se trasladan al domingo. Puede cambiarse en *Ajustes*.
- El propio de Ecuador incluido (San Miguel Febres Cordero, 9 de febrero; Santa Mariana de Jesús, 26 de mayo) aparece marcado **"verificar"**. Su rango exacto debe confirmarse con el **Ordo de la Conferencia Episcopal Ecuatoriana**. Nuestra Señora de Guadalupe figura como fiesta, según el calendario propio de América Latina.
- En *Ajustes → Celebraciones locales* puede añadir fiestas diocesanas o patronales. Se guardan en la base de datos y siguen las reglas de precedencia.
- **Lecturas:** por defecto se enlaza a Vatican News en español (`https://www.vaticannews.va/es/evangelio-de-hoy/{yyyy}/{mm}/{dd}.html`). Si su diócesis usa otra fuente con fechas en la URL, cambie la plantilla en *Ajustes*.

### Limitaciones conocidas (para no presentar datos inexactos)

- Las precedencias siguen las Normas Universales de forma simplificada. Cubren el traslado de solemnidades impedidas (incluidos San José en Semana Santa y la Anunciación en Semana Santa u Octava de Pascua) y las conmemoraciones en Cuaresma y del 17 al 24 de diciembre. Los choques muy raros entre dos solemnidades se trasladan al día libre siguiente.
- El santoral incluye solemnidades, fiestas y memorias obligatorias del Calendario Romano General, más algunas memorias libres marianas. No están todas las memorias libres: añádalas como celebraciones locales si las necesita.

## Contenido y derechos de autor

La biblioteca inicial (28 cantos) está **toda en español** y es **litúrgica**:

1. **Ordinario de la Misa y aclamaciones:** Señor, ten piedad; Gloria; Santo; las tres aclamaciones memoriales; Padre nuestro; Cordero de Dios; Aleluya; Honor y gloria a ti, Señor Jesús (Cuaresma); Santo Dios (Viernes Santo).
2. **Respuestas de salmos:** Salmos 22, 103 y 117. Solo se incluye la respuesta; las estrofas se toman del Leccionario.
3. **Cantos tradicionales de dominio público:** Cantemos al Amor de los amores, Bendito bendito, Oh buen Jesús, Noche de paz, Perdón oh Dios mío, Perdona a tu pueblo, Salve salve cantaban, Oh María Madre mía, la Salve, el Avemaría y Reina del cielo.
4. **Traducciones propias del Cantoral** de antífonas latinas antiguas: Cielos, destilad el rocío; Cristo se hizo obediente; Donde hay caridad y amor.

Al abrir la app, si ya tenía la biblioteca anterior (con cantos en latín), se retiran los cantos en latín que no haya modificado y se agregan los nuevos.
Los **acordes son una armonización sugerida propia** de la aplicación y son editables. No se incluyen cantos contemporáneos protegidos. Para ampliar la biblioteca, importe cantos propios, autorizados o de dominio público, y registre la fuente y el enlace en cada ficha. Fuentes útiles: CPDL, GregoBase e Hymnary.org (verifique el estado de derechos de cada texto).

## Pruebas

```powershell
node tests/test.js
```

Son 16 grupos de pruebas. Cubren el análisis de acordes americanos y latinos, la transposición cromática completa, los sufijos y bajos, la ortografía según la tonalidad, ChordPro y la conversión desde acordes sobre la letra, las notas de los acordes y las digitaciones. En el calendario cubren fechas de Pascua conocidas, Adviento, fechas móviles, celebraciones concretas, traslados (Inmaculada 2024, Anunciación 2024 y San José 2035), conmemoraciones en Cuaresma, el propio de Ecuador y el cálculo sin errores de todos los días de 1990 a 2100.
