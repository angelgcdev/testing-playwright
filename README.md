# Testora

Aplicación personal de pruebas web. El panel y el motor se ejecutan en el mismo equipo. MySQL de Laragon guarda la configuración y el historial.

## Grabar una prueba

1. Inicia MySQL en Laragon. Ejecuta `npm run dev` y abre [Testora](http://127.0.0.1:3000). Mantén la aplicación bajo prueba en otro puerto.
2. Elige el proyecto en el menú lateral y el entorno en la barra superior. En **Recursos** puedes gestionar proyectos y archivos.
3. En **Mis pruebas**, pulsa **Crear prueba** y escribe un nombre. En **URL de inicio**, pega la URL completa de la página del mismo entorno, por ejemplo `https://ejemplo.com/login`. En **Opciones avanzadas** puedes elegir pasos previos si ya guardaste un flujo. Deja la dirección vacía para continuar donde termine ese flujo.
4. Inicia la grabación. Trabaja en la ventana de Playwright, utilizando solo datos de prueba. Los clics producen acciones reales en el sitio. Para pausar y reanudar vuelve a Testora.
5. Para verificar un resultado, pulsa **Validar** en la barra flotante y selecciona el elemento esperado. Pulsa **Detener** para revisar el borrador. La sesión termina a los 30 minutos o al cerrar la ventana.
6. El editor se abre al terminar. Pulsa un paso para cambiarlo o arrastra su número para reordenarlo. Pulsa **Guardar** o **Guardar y ejecutar**. Para reutilizar el recorrido, abre **Opciones de grabación**, elige **Guardar como flujo** y guarda los cambios.
7. En **Mis pruebas**, pulsa **Ejecutar** o abre la lupa y elige **Seleccionar varias**. Desde el menú lateral puedes abrir **Grupos** y **Flujos** o consultar resultados y evidencias en **Historial**.

En una prueba o flujo guardado, abre un paso y despliega **Más acciones** para **Insertar paso después**, **Ejecutar hasta aquí** o **Grabar desde aquí**. Las dos últimas opciones reproducen el recorrido desde el inicio hasta el paso elegido, inclusive. Pueden repetir operaciones reales. Guarda tus cambios antes de usarlas. Las ejecuciones parciales aparecen en el historial sin cambiar el último resultado completo. Al reanudar, los pasos nuevos se insertan antes del resto del recorrido. Revisa el borrador antes de guardar.

Durante la grabación, **Validar** resalta el elemento y ofrece comprobaciones según el campo. **Deshacer** retira la última acción nueva del borrador sin revertirla en el sitio. Al reproducir pasos nuevos, Testora puede utilizar un selector alternativo único si falta el principal. El resultado indica cuándo se utilizó. Las pruebas antiguas conservan sus selectores.

Cada proyecto permite un borrador pendiente. Guárdalo o descártalo antes de volver a grabar. La grabación funciona en la pestaña principal del origen configurado, incluidos los modales del mismo documento. No incluye iframes, otras pestañas ni cambios directos desde la barra de direcciones.

## Datos aleatorios

Al revisar una grabación, los campos reconocidos se marcan como **Generado**. Pasa el cursor sobre el interruptor para ver el tipo y un ejemplo. En la fila del paso de escritura, cambia de **Generado** a **Manual** para editar el texto. Al volver a **Generado**, se oculta el campo y se conserva el texto manual. En campos no reconocidos, activar el interruptor individual genera texto de ejemplo. Desactiva **Datos aleatorios** para volver a los valores grabados. Las credenciales protegidas quedan fuera de la generación.

Para confirmar un correo o buscar el cliente creado, abre el menú **⋮** de un paso posterior y elige el paso de origen en **Reutilizar dato**. También puedes reutilizarlo en **Valor**, **Texto exacto** y **Contiene**. El origen debe estar habilitado y aparecer antes en la misma prueba o flujo. Si grabaste una validación con texto fijo, cambia su origen para que compruebe el nuevo valor.

El motor carga Faker en español al ejecutar un generador. Cada intento y cada llamada a un flujo utiliza sus propios datos. Los correos usan identificadores aleatorios en el dominio de ejemplo `example.com`. Los teléfonos tienen nueve dígitos por defecto. Los demás valores pueden repetirse.

## Proyectos y entornos

En **Proyectos**, abre un proyecto para ver **General** y **Entornos**. Al crear un proyecto se crea el entorno Local con la URL indicada. Puedes desplegar **Credenciales de prueba** para añadir una cuenta opcional. Para crear otro entorno, abre **Entornos → Nuevo entorno**. El selector superior permite cambiar el entorno activo o abrir **Gestionar entornos**.

Cada entorno tiene su propia cuenta. Al grabar, si el texto escrito coincide con el usuario configurado, Testora usa `{{EMAIL}}`. Los campos de contraseña se registran como `{{SECRET_PASSWORD}}`, sin guardar la contraseña escrita. Al ejecutar se usa la contraseña configurada en el entorno activo. Si falta, podrás configurarla. No se detectan inicios de sesión ni se ofrece guardar credenciales al detener la grabación.

## Datos y seguridad

- Solo uso local en el puerto 3000, sin cuentas de acceso. Evita exponer el servidor a la red. Elige un puerto distinto para la aplicación bajo prueba si también usa el 3000.
- Prisma mantiene dos tablas. Project contiene los entornos, selectores, casos, flujos, suites y ajustes como JSON versionado. Job guarda una copia de la configuración al iniciar la tarea y sus resultados. La interfaz presenta las últimas 200 tareas por proyecto. Los porcentajes cuentan ejecuciones terminadas, una por suite o caso individual.
- Las variables normales y los valores escritos se guardan en MySQL. En Proyectos → Entornos → Editar guarda el correo y la contraseña de prueba. En cada paso Escribir elige Correo del entorno o Contraseña del entorno. La contraseña se cifra con una clave local generada por Testora y solo se rellena en campos de tipo password del origen del entorno. Para reemplazarla escribe una nueva. Para quitarla marca Eliminar la contraseña guardada. La configuración anterior TESTORA_SECRET_PASSWORD en .env sigue disponible como alternativa si existe. Las trazas se desactivan cuando la configuración de ejecución incluye la variable de contraseña. Las capturas, videos, trazas y mensajes de error pueden mostrar información privada. Usa cuentas de prueba. No compartas .env ni storage.
- Las evidencias de storage se conservan indefinidamente de forma predeterminada. Una retención positiva en días activa la limpieza horaria y al arrancar. Los archivos de prueba son independientes de esta limpieza.
- Los controles dentro de iframes, canvas, ventanas emergentes y autenticación externa pueden necesitar adaptaciones. La navegación está limitada al origen del entorno. El motor procesa una tarea a la vez y hasta cuatro casos simultáneos por suite.
- Para trasladar las credenciales conserva también .testora/credentials.key en privado y por separado. Si falta la clave, vuelve a guardar las contraseñas desde Proyectos → Entornos. Para copias de seguridad conserva la base de datos, .env y la carpeta storage en un lugar privado.

## Instalación en otro equipo

Node.js 24 y MySQL 8. Crea una base vacía y un usuario con permisos solo en esa base. Define en .env `DATABASE_URL=mysql://USUARIO:CLAVE@127.0.0.1:3306/testing_playwright`. Codifica los caracteres especiales de la URL. Ejecuta `npm ci`, `npm run setup`, `npx playwright install chromium firefox webkit` y `npm run dev`. En una base vacía abre Proyectos para registrar la URL de tu aplicación.

La compilación local usa `npm run build` y `npm start`. Ejecuta una sola instancia. Si se interrumpe el proceso, las tareas activas quedarán marcadas como interrumpidas al reiniciar.

## Verificación

Con la plataforma activa, ejecuta `npm test`. La prueba usa un formulario local temporal y valida la grabación, edición y ejecución de un caso con un modal.

## Archivos de prueba

En el menú lateral abre **Archivos**. Pulsa **Subir archivo** o arrastra uno a la zona de carga. Puedes usar un nombre descriptivo y filtrar por formato. Se admite un archivo por carga, hasta 25 MB, incluidos archivos vacíos para pruebas negativas.

Durante la grabación utiliza el selector de archivos del formulario. Si ya hay un solo archivo de prueba con el mismo nombre original, el paso se vincula a ese archivo. Si falta, selecciónalo o usa **+ Subir nuevo archivo** en el editor al guardar.

El lápiz permite renombrar o reemplazar y consultar las referencias directas e indirectas. Al reemplazar se conserva el identificador. Antes de eliminar, quita los pasos que lo usan. Espera a que terminen las tareas del proyecto antes de reemplazar o eliminar archivos.

Los metadatos están en el JSON del proyecto de MySQL. Haz copia también de storage/uploads.

Con Testora activo en el puerto 3000, ejecuta `node --env-file=.env tests/files-smoke.cjs` para verificar la carga local en un proyecto temporal.

