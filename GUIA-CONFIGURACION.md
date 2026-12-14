# Guía de configuración con GitHub

Con una sola cuenta gratuita de GitHub se consiguen tres cosas:

- **publicar la app** en internet, para abrirla e instalarla en el PC y en el celular;
- **guardar los cantos**, que quedan en el archivo `data/cantoral.json` del repositorio;
- que **lo que Erwin cambie llegue a todos** los dispositivos.

Se hace **una sola vez** y toma unos 20 minutos.

---

## Paso 1. Crear la cuenta y el repositorio

1. Entre a **https://github.com** y cree una cuenta gratuita. Anote su **nombre de usuario**, por ejemplo `erwin-coro`.
2. Pulse **+** (arriba a la derecha) → **New repository**.
3. En *Repository name* escriba `cantoral`.
4. Marque **Public**. GitHub Pages gratuito necesita que el repositorio sea público; los cantos se podrán ver, pero solo usted podrá cambiarlos.
5. Pulse **Create repository**.

## Paso 2. Poner sus datos en la app

1. En la carpeta del Cantoral, abra `js/config.js` con el Bloc de notas.
2. Escriba su usuario y el nombre del repositorio:

   ```js
   githubUser: 'erwin-coro',
   githubRepo: 'cantoral',
   ```

3. Guarde el archivo.

## Paso 3. Subir la app

1. En la página del repositorio, pulse **uploading an existing file** (o **Add file → Upload files**).
2. Arrastre **todo el contenido** de la carpeta del Cantoral: `index.html`, las carpetas `js`, `css` e `icons`, y los demás archivos.
3. Pulse **Commit changes**.

## Paso 4. Activar la publicación (GitHub Pages)

1. En el repositorio vaya a **Settings → Pages**.
2. En *Source* elija **Deploy from a branch**. En *Branch* elija **main** y la carpeta **/ (root)**. Pulse **Save**.
3. Espere uno o dos minutos y recargue la página. Aparecerá la dirección de su app, por ejemplo:

   **`https://erwin-coro.github.io/cantoral/`**

   Esa es la dirección que se comparte con el coro.

## Paso 5. Crear el token, la "llave" con la que solo Erwin escribe

1. En GitHub pulse su foto → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. En *Token name* escriba `Cantoral`. En *Expiration* elija la duración más larga que le permita.
3. En *Repository access* elija **Only select repositories** y marque `cantoral`.
4. En *Permissions → Repository permissions* busque **Contents** y elija **Read and write**.
5. Pulse **Generate token** y **copie el token** (empieza con `github_pat_`). GitHub lo muestra **una sola vez**.

> **No comparta el token.** Quien lo tenga podría modificar los cantos. Si pierde un teléfono, borre el token en GitHub (en la misma página donde lo creó) y cree uno nuevo.

## Paso 6. En los dispositivos de Erwin (PC y celular)

1. Abra la dirección de la app y escriba el usuario **erwin**.
2. Vaya a **Ajustes**, pegue el token en **Token de GitHub** y pulse **Guardar y comprobar**.
3. **Solo la primera vez**, en un dispositivo, pulse **Publicar toda mi biblioteca**.
4. Instale la app:
   - **PC:** use el botón **Instalar app** del menú, o el ícono ⊕ de la barra de direcciones de Chrome o Edge.
   - **Android:** en Chrome, menú ⋮ → **Instalar aplicación**.
   - **iPhone:** en Safari, Compartir → **Agregar a inicio**.

## Paso 7. En los celulares del coro

1. Abra la misma dirección y escriba el usuario **coro**.
2. Instale la app igual que en el paso 6.

El coro no necesita cuenta ni token.

---

## Documentos de Word

En el menú hay una sección **Documentos**.

**Para subir un documento (Erwin):**
1. Pulse **＋ Subir documento de Word** y elija el archivo `.docx`.
2. Escriba el título.
3. Marque el tiempo litúrgico, o varios. Si no marca ninguno, el documento queda en «Todo el año».

**Para editar o borrar (Erwin):** abra el documento y use **Editar**, para cambiar los datos o reemplazar el archivo, o **Eliminar**.

**El coro:** ve los documentos ordenados por tiempo litúrgico, con una marca en el **tiempo actual**. Los lee dentro de la app, puede agrandar la letra (A+), usar la pantalla completa o descargarlos.

Tenga en cuenta:
- Solo se aceptan archivos **.docx**. Si tiene un **.doc** antiguo, ábralo en Word y use *Archivo → Guardar como → Documento de Word (.docx)*.
- Tamaño máximo: 15 MB por documento.
- Dentro de la app se muestran texto, negritas, colores, viñetas, tablas y acordes alineados. Las **imágenes** no se muestran: para verlas, use **Descargar**.
- Los archivos se guardan en la carpeta `data/docs` de su repositorio de GitHub. Como el repositorio es público, **no suba documentos con datos privados**, por ejemplo teléfonos o direcciones.
- Un documento recién subido puede tardar unos minutos en abrirse en los celulares del coro.

## ¿Cuánto tardan en llegar los cambios?

- Cuando Erwin guarda, el cambio se sube a GitHub en uno o dos segundos.
- Los otros dispositivos de Erwin lo ven en unos **20 segundos**.
- Los celulares del coro lo reciben en **1 a 5 minutos**, porque GitHub guarda una copia temporal del archivo. También se actualizan al abrir la app.
- Sin internet, cada dispositivo sigue funcionando con lo último que recibió. Lo que Erwin edite sin conexión se sube solo al volver la señal.

En el menú lateral, el indicador **☁ Sincronizado** confirma que todo está al día.

## Preguntas frecuentes

- **¿Por qué no hay contraseña al entrar?**
  Así lo pidió. La protección real es el token. Aunque alguien escriba «erwin», sin el token sus cambios no salen de su propio teléfono.

- **El token venció.**
  Cree uno nuevo (paso 5) y péguelo en Ajustes, en cada dispositivo de Erwin.

- **¿Cómo actualizo la app si recibo una versión nueva?**
  Vuelva a subir los archivos al repositorio (paso 3). Los cantos no se pierden, porque están en `data/cantoral.json`, que no forma parte de los archivos que sube.

- **¿Puedo ver el historial de cambios?**
  Sí. En el repositorio, cada guardado queda como un *commit*, así que puede ver o recuperar versiones anteriores de `data/cantoral.json`.

- **¿Y si quiero que los cambios lleguen al coro en segundos?**
  Existe la opción de Supabase: está en `supabase/setup.sql` y en la parte «Alternativa» de `js/config.js`. Si se configura GitHub, la app usa GitHub.
