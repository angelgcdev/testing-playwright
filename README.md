# Testora

Aplicación personal de pruebas web. El panel y el motor se ejecutan en el mismo equipo. MySQL de Laragon guarda la configuración y el historial.

## Grabar una prueba

1. Inicia MySQL en Laragon. Ejecuta `npm run dev` y abre [Testora](http://127.0.0.1:3000). Mantén la aplicación bajo prueba en otro puerto.
2. Abre **Configuración** para gestionar proyectos, ambientes y archivos. Elige el proyecto y el ambiente en la barra superior.
3. En **Mis pruebas**, pulsa **Crear prueba** y escribe un nombre. La dirección inicial usa el ambiente activo. Puedes indicar otra ruta del mismo sitio, por ejemplo /login. En **Opciones avanzadas** puedes elegir pasos previos si ya guardaste un flujo. Deja la dirección vacía para continuar donde termine ese flujo.
4. Inicia la grabación. Trabaja en la ventana de Playwright, utilizando solo datos de prueba. Los clics producen acciones reales en el sitio. Para pausar y reanudar vuelve a Testora.
5. Para verificar un resultado, pulsa **Validar** en la barra flotante y selecciona el elemento esperado. Pulsa **Detener** para revisar el borrador. La sesión termina a los 30 minutos o al cerrar la ventana.
6. El editor se abre al terminar. Pulsa un paso para cambiarlo o arrastra su número para reordenarlo. Pulsa **Guardar** o **Guardar y ejecutar**. Para reutilizar el recorrido, abre **Opciones de grabación**, elige **Guardar como flujo** y guarda los cambios.
7. En **Mis pruebas**, pulsa **Ejecutar** o abre la lupa y elige **Seleccionar varias**. Pulsa el título **Mis pruebas** para cambiar a **Grupos** o **Pasos reutilizables**. El reloj de la barra superior abre el historial con los resultados y evidencias.

En una prueba o flujo guardado, abre un paso y despliega **Más acciones** para **Insertar paso después**, **Ejecutar hasta aquí** o **Grabar desde aquí**. Las dos últimas opciones reproducen el recorrido desde el inicio hasta el paso elegido, inclusive. Pueden repetir operaciones reales. Guarda tus cambios antes de usarlas. Las ejecuciones parciales aparecen en el historial sin cambiar el último resultado completo. Al reanudar, los pasos nuevos se insertan antes del resto del recorrido. Revisa el borrador antes de guardar.

Durante la grabación, **Validar** resalta el elemento y ofrece comprobaciones según el campo. **Deshacer** retira la última acción nueva del borrador sin revertirla en el sitio. Al reproducir pasos nuevos, Testora puede utilizar un selector alternativo único si falta el principal. El resultado indica cuándo se utilizó. Las pruebas antiguas conservan sus selectores.

Cada proyecto permite un borrador pendiente. Guárdalo o descártalo antes de volver a grabar. La grabación funciona en la pestaña principal del origen configurado, incluidos los modales del mismo documento. No incluye iframes, otras pestañas ni cambios directos desde la barra de direcciones.

## Recordar un inicio de sesión

En **Crear prueba**, marca **Recordar credenciales de prueba** antes de iniciar la grabación. Escribe el usuario y la contraseña en el sitio de prueba y detén la grabación. En **Credenciales de prueba**, selecciona el usuario que escribiste y pulsa **Guardar**. Si ya hay una contraseña, confirma el reemplazo. Cada ambiente tiene una cuenta compartida por sus pruebas.

Graba un único inicio de sesión con un campo de contraseña. La contraseña queda cifrada en el borrador hasta que lo guardes o descartes. Si dejas **No cambiar las credenciales del ambiente**, se conserva la cuenta anterior. Para una grabación previa, configura la cuenta en **Configuración → Ambientes → Editar** y elige **Correo del ambiente** y **Contraseña del ambiente** en los pasos de escritura.

## Datos y seguridad

- Solo uso local en el puerto 3000, sin cuentas de acceso. Evita exponer el servidor a la red. Elige un puerto distinto para la aplicación bajo prueba si también usa el 3000.
- Prisma mantiene dos tablas. Project contiene los ambientes, selectores, casos, flujos, suites y ajustes como JSON versionado. Job guarda una copia de la configuración al iniciar la tarea y sus resultados. La interfaz presenta las últimas 200 tareas por proyecto. Los porcentajes cuentan ejecuciones terminadas, una por suite o caso individual.
- Las variables normales y los valores escritos se guardan en MySQL. En Ambientes → Editar guarda el correo y la contraseña de prueba. En cada paso Escribir elige Correo del ambiente o Contraseña del ambiente. La contraseña se cifra con una clave local generada por Testora y solo se rellena en campos de tipo password del origen del ambiente. Para reemplazarla escribe una nueva. Para quitarla marca Eliminar la contraseña guardada. La configuración anterior TESTORA_SECRET_PASSWORD en .env sigue disponible como alternativa si existe. Las trazas se desactivan cuando la configuración de ejecución incluye la variable de contraseña. Las capturas, videos, trazas y mensajes de error pueden mostrar información privada. Usa cuentas de prueba. No compartas .env ni storage.
- Las evidencias de storage se conservan indefinidamente de forma predeterminada. Una retención positiva en días activa la limpieza horaria y al arrancar. Los archivos de prueba son independientes de esta limpieza.
- Los controles dentro de iframes, canvas, ventanas emergentes y autenticación externa pueden necesitar adaptaciones. La navegación está limitada al origen del ambiente. El motor procesa una tarea a la vez y hasta cuatro casos simultáneos por suite.
- Para trasladar las credenciales conserva también .testora/credentials.key en privado y por separado. Si falta la clave, vuelve a guardar las contraseñas desde Ambientes. Para copias de seguridad conserva la base de datos, .env y la carpeta storage en un lugar privado.

## Instalación en otro equipo

Node.js 24 y MySQL 8. Crea una base vacía y un usuario con permisos solo en esa base. Define en .env `DATABASE_URL=mysql://USUARIO:CLAVE@127.0.0.1:3306/testing_playwright`. Codifica los caracteres especiales de la URL. Ejecuta `npm ci`, `npm run setup`, `npx playwright install chromium firefox webkit` y `npm run dev`. En una base vacía abre Proyectos para registrar la URL de tu aplicación.

La compilación local usa `npm run build` y `npm start`. Ejecuta una sola instancia. Si se interrumpe el proceso, las tareas activas quedarán marcadas como interrumpidas al reiniciar.

## Verificación

Con la plataforma activa, ejecuta `npm test`. La prueba usa un formulario local temporal y valida la grabación, edición y ejecución de un caso con un modal.

## Archivos de prueba

En el menú del proyecto abre **Archivos de prueba**. Pulsa **Subir archivo** o arrastra uno a la zona de carga. Puedes usar un nombre descriptivo y filtrar por formato. Se admite un archivo por carga, hasta 25 MB, incluidos archivos vacíos para pruebas negativas.

Durante la grabación utiliza el selector de archivos del formulario. Si ya hay un solo archivo de prueba con el mismo nombre original, el paso se vincula a ese archivo. Si falta, selecciónalo o usa **+ Subir nuevo archivo** en el editor al guardar.

El lápiz permite renombrar o reemplazar y consultar las referencias directas e indirectas. Al reemplazar se conserva el identificador. Antes de eliminar, quita los pasos que lo usan. Espera a que terminen las tareas del proyecto antes de reemplazar o eliminar archivos.

Los metadatos están en el JSON del proyecto de MySQL. Haz copia también de storage/uploads.

Con Testora activo en el puerto 3000, ejecuta `node --env-file=.env tests/files-smoke.cjs` para verificar la carga local en un proyecto temporal.

