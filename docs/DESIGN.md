# Guía de diseño · Testing Playwright

Estas convenciones aplican a **Testing Playwright**, aplicación local para grabar, editar, organizar y ejecutar pruebas web E2E con Playwright. La interfaz debe ser limpia, legible y responsive, con jerarquía visual clara mediante tipografía, espacio y contraste.

---

## Minimalismo y jerarquía visual

Agrupa por proximidad, alinea el contenido y deja más espacio entre secciones que entre elementos relacionados. La acción principal debe reconocerse de un vistazo.

- **Tarjetas y navegación.** Usa `bg-card` y `bg-sidebar` sin bordes decorativos innecesarios. En modo claro aplica una elevación sutil (`shadow-card`, `0 2px 8px` al 4 %) a las tarjetas principales. Mantén la barra lateral y las tarjetas oscuras sin sombra. Evita tarjetas dentro de tarjetas. Solo indica interacción al pasar el cursor si el elemento responde al clic.
- **Formularios.** Mantén etiquetas visibles, fondos de campo y contornos funcionales. Conserva el borde cuando permita reconocer un campo, casilla, selector o zona de carga de archivos. Nunca quites el indicador de foco por teclado.
- **Acciones.** Destaca una acción principal por contexto (por ejemplo, *Crear prueba*, *Guardar*, *Ejecutar*). Usa fondo neutro para las secundarias y la variante `ghost` para acciones discretas. En filtros, indica la selección visualmente y con `aria-pressed`. Conserva las confirmaciones destructivas.
- **Listas y tablas.** Usa separadores horizontales sutiles para seguir cada fila (casos, flujos, entornos, historial y archivos). Evita marcos exteriores recargados. Muestra contadores claros y, si una lista está vacía, ofrece una sola acción principal para crear el primer elemento.
- **Elevación.** Reserva una sombra suave (`shadow-floating`) para menús, diálogos, paneles laterales (`Sheet`), avisos (`Sonner`), popover de `driver.js` y controles flotantes (como el indicador de pruebas activas). Evita acumular borde grueso y sombra pesada.
- **Esquinas.** Usa `rounded-xl` para controles y `rounded-2xl` para tarjetas y modales.
- **Movimiento.** Prefiere transiciones de color de 150–200 ms. Respeta `prefers-reduced-motion` (ya configurado en `app/globals.css`).
- **Alcance y shell.** La aplicación usa `SidebarProvider`, `AppSidebar` y `AppHeader` (sin cuentas de acceso ni barra inferior móvil). Los portales de Radix (`Dialog`, `Sheet`, `DropdownMenu`, `Select`, `Tooltip`) y el tour de `driver.js` deben compartir exactamente los mismos tokens de tema.

---

## Identidad y logo

- **Nombre del producto:** **Testing Playwright**.
- **Isotipo:** dos ventanas de navegador en tonos azul/cian con icono de *play* y *check* blanco (representa navegador + ejecución + prueba exitosa).
- **Uso en la interfaz:** en `AppSidebar`, `AppHeader` y favicon conviene usar el **isotipo en SVG** (sin borde gris exterior para que se vea limpio en modo oscuro) acompañado del nombre `Testing Playwright` en texto real con **Google Sans**.

---

## Paleta de colores

La identidad de **Testing Playwright** parte de una gama azul de 5 tonos (`#01579B`, `#0277BD`, `#0288D1`, `#039BE5`, `#03A9F4`) combinada con neutros azulados muy suaves.

### Colores de marca

| Color         | HEX       | Uso principal                                              |
| ------------- | --------- | ---------------------------------------------------------- |
| Azul profundo | `#01579B` | Acción principal y enlaces en modo claro (`> 7:1` blanco)  |
| Azul intenso  | `#0277BD` | Hover de acción principal en modo claro                    |
| Azul medio    | `#0288D1` | Foco (`--ring`) en claro, iconos activos e indicadores     |
| Azul vivo     | `#039BE5` | Acentos visuales, progreso e indicadores de ejecución      |
| Azul cian     | `#03A9F4` | Acción principal, enlaces y foco en modo oscuro            |

> **Nota de contraste:** `#03A9F4` y `#039BE5` no alcanzan 4.5:1 con texto blanco encima. Úsalos para el **modo oscuro** (con texto oscuro `#061324`), acentos gráficos, iconos o bordes de foco; en modo claro usa `#01579B` / `#0277BD` para botones primarios y enlaces.

### Temas de la interfaz

Usa neutros azulados y separa las superficies mediante cambios de luminosidad, espacio y sombras suaves.

| Función                                  | Variable CSS           | Claro     | Oscuro                 |
| ---------------------------------------- | ---------------------- | --------- | ---------------------- |
| Fondo general                            | `--background`         | `#F2F6FA` | `#081220`              |
| Barra lateral                            | `--sidebar`            | `#FFFFFF` | `#0E1A2B`              |
| Tarjetas                                 | `--card`               | `#FFFFFF` | `#132238`              |
| Modales, desplegables y tour             | `--popover`            | `#FFFFFF` | `#1A2C44`              |
| Fondo de campos                          | `--field`              | `#EFF4F9` | `#0B1626`              |
| Bordes decorativos                       | `--border`             | `#DCE5F0` | `#23364F`              |
| Borde de campo                           | `--input`              | `#7A8FA6` | `#5E7894`              |
| Texto principal                          | `--foreground`         | `#0D1B2A` | `#EDF4FC`              |
| Texto secundario                         | `--muted-foreground`   | `#4A6078` | `#96AEC7`              |
| Acción principal y enlaces               | `--primary`            | `#01579B` | `#03A9F4`              |
| Acción principal al pasar el cursor      | `--primary-hover`      | `#0277BD` | `#4FC3F7`              |
| Foco por teclado                         | `--ring`               | `#0288D1` | `#03A9F4`              |
| Texto e iconos sobre la acción principal | `--primary-foreground` | `#FFFFFF` | `#061324`              |
| Fondo de selección / ítem activo         | `--accent`             | `#E1F5FE` | `rgba(3, 169, 244, 0.14)` |
| Texto e iconos sobre la selección        | `--accent-foreground`  | `#01579B` | `#4FC3F7`              |

### Estados y accesibilidad

| Estado                                | Variable CSS          | Claro     | Oscuro    |
| ------------------------------------- | --------------------- | --------- | --------- |
| Éxito (prueba exitosa)                | `--success`           | `#15803D` | `#4ADE80` |
| Advertencia / pendiente               | `--warning`           | `#B45309` | `#FBBF24` |
| Acción destructiva                    | `--destructive`       | `#DC2626` | `#F87171` |
| Acción destructiva al pasar el cursor | `--destructive-hover` | `#B91C1C` | `#FCA5A5` |
| Mensaje de error (prueba fallida)     | `--error`             | `#B91C1C` | `#F87171` |
| Información / en curso                | `--info`              | `#0288D1` | `#38BDF8` |

- Acompaña cada estado (*Exitosa*, *Fallida*, *Pendiente*, *En curso*, *Detenida*, *Interrumpida*) con una etiqueta o icono legible, nunca solo color.
- Identifica la selección también mediante un indicador visible (por ejemplo, una marca de verificación o borde/fondo activo).
- Exige al menos **4.5:1** para texto normal y **3:1** para indicadores de foco, iconos funcionales y bordes necesarios para identificar controles. Comprueba el contraste sobre el fondo real, también al pasar el cursor y con transparencias.

### Aplicación en el código

Centraliza los valores en [globals.css](../app/globals.css) mediante `:root` y `.dark`, y expón las variables en `@theme inline` para Tailwind v4. Reutiliza los mismos tokens en shadcn/ui (`components/ui/`), `Sonner` y los estilos del tour de `driver.js`.

Usa clases semánticas como `bg-primary text-primary-foreground`, `bg-card text-card-foreground`, `bg-sidebar`, `text-muted-foreground` y `focus-visible:ring-ring`. Evita valores HEX sueltos y colores fijos en componentes.

> **Estado actual en el repositorio:** `app/globals.css` ya define los tokens base de shadcn/ui (`--background`, `--foreground`, `--card`, `--popover`, `--primary`, `--secondary`, `--muted`, `--accent`, `--destructive`, `--border`, `--input`, `--ring`, `--sidebar*`). Los tokens extendidos (`--field`, `--primary-hover`, `--destructive-hover`, `--success`, `--warning`, `--error`, `--info`, `shadow-card`, `shadow-floating`) se añadirán al aplicar esta guía.

---

## Tipografía

- **Fuente principal:** **Google Sans** (variable, SIL Open Font License), para toda la interfaz, encabezados, botones y formularios.
- **Fuente monospace:** **Google Sans Code** (variable, SIL Open Font License), para URLs, selectores CSS/XPath, variables de entorno (`{{EMAIL}}`, `{{SECRET_PASSWORD}}`), trazas, tiempos y logs.
- **Carga local:** al ser una app local, sírvelas con `next/font/google` o `@fontsource` para evitar peticiones externas en tiempo de ejecución.

Los tamaños suponen una base de `1rem = 16px`:

| Nivel                  | Tamaño base | Desde `md` | Interlineado | Uso recomendado                                                                   |
| ---------------------- | ----------: | ---------: | ------------ | --------------------------------------------------------------------------------- |
| Título 1               |       24 px |      30 px | `1.25`       | Encabezado de página (`Mis pruebas`, `Flujos`, `Entornos`, `Historial`), peso 700 |
| Título 2               |       20 px |      24 px | `1.3`        | Secciones principales y títulos de modales/paneles, peso 700                      |
| Título 3               |       16 px |      18 px | `1.3`        | Subsecciones y encabezados de tarjeta, peso 600                                   |
| Normal                 |       15 px |      15–16 px | `1.5`     | Texto principal y descripciones largas                                            |
| Campos                 |       16 px |      14 px | `1.4`        | Inputs, textareas y selectores (16 px en móvil evita zoom automático al enfocar)  |
| Controles y detalle    |       14 px |      14 px | `1.4`        | Botones, enlaces, subtítulos y descripciones cortas                               |
| Etiquetas              |       14 px |      14 px | `1.4`        | Etiquetas de formulario, peso 500                                                 |
| Metadatos              |       12 px |      12 px | `1.3`        | Fechas, duraciones, rutas y texto secundario                                      |
| Insignias y contadores |       12 px |      12 px | `1.3`        | Badges de estado y contadores, peso 600 + `tabular-nums`                          |

Si defines utilidades tipográficas personalizadas (como `text-heading-1` o `text-caption`) en [globals.css](../app/globals.css), regístralas en [utils.ts](../lib/utils.ts) para que `cn()` (`tailwind-merge`) las distinga de las clases de color.

- **Tamaño mínimo legible:** `12px` para texto de interfaz.
- **Espaciado entre letras:** `tracking-tight` en títulos, `tracking-normal` en cuerpo y controles, y `tracking-wide` / `tracking-wider` solo en etiquetas cortas en mayúsculas.
- **Cifras alineadas:** usa `tabular-nums` en contadores, duraciones, pesos de archivo y fechas en tablas.

---

## Cuadrícula de 8 puntos

Usa la escala estándar de Tailwind CSS v4 alineada a múltiplos de 8 px (`1rem = 16px`):

| Caso                                     | Medida de referencia | Clases Tailwind                    |
| ---------------------------------------- | -------------------: | ---------------------------------- |
| Separación entre icono y texto           |                 8 px | `gap-2`                            |
| Separación entre campos de un formulario |             16–24 px | `space-y-4 md:space-y-6`           |
| Relleno interior de tarjetas y modales   |             16–24 px | `p-4` (móvil) / `p-6` (escritorio) |
| Separación entre secciones               |             32–40 px | `gap-8 md:gap-10`                  |
| Radio en controles y tarjetas            |             12–16 px | `rounded-xl` / `rounded-2xl`       |

- Deja 8 px entre etiqueta y campo. Usa 16 px entre tarjetas en móvil y 24 px en escritorio.
- En el editor de pasos y el grabador puedes ajustar la densidad vertical para mantener las acciones principales al alcance.

---

## Pautas de interfaz y experiencia responsive

- **Consistencia de componentes:** reutiliza las primitivas de `components/ui/` (shadcn/ui) para mantener altura, relleno y tipografía uniformes en botones, inputs, checkboxes, selectores, diálogos y paneles laterales.
- **Tailwind primero, `globals.css` para lo global:** usa utilidades de Tailwind en los componentes y reserva [globals.css](../app/globals.css) para tokens del tema, reglas globales y estilos de `driver.js`.
- **Formularios claros:** etiqueta todos los campos, muestra cada error de validación de forma visible (cerca del campo o en el `role="alert"` del modal) y acompaña cada estado con texto legible.
- **Desbordamiento seguro:** en contenedores `flex` o `grid` con nombres largos de pruebas, flujos, URLs o archivos adjuntos, aplica `min-w-0` en los padres y `truncate` o `break-words` en el texto.
- **Iconografía y confirmaciones:** usa únicamente `lucide-react` con tamaños uniformes por contexto (`size-4` en botones/inputs, `size-5` en navegación). Para acciones destructivas (eliminar proyecto, caso, flujo, entorno o archivo, descartar grabación), usa confirmación explícita con `Dialog` y feedback mediante `Sonner`.
- **Estados completos:** toda lista o flujo debe contemplar estado vacío (mensaje breve + acción sugerida), estado de carga/envío (botón deshabilitado o spinner claro sin saltos visuales) y manejo visible de errores.
- **Tour guiado (`driver.js`):** mantén los popovers alineados con `--popover`, `--popover-foreground`, `--border`, `--primary` y `--primary-foreground` para que se vean coherentes en claro y oscuro.

---

## Revisión antes de entregar

- [ ] ¿Se identifica de un vistazo la acción principal y qué elementos son clicables?
- [ ] ¿Cada borde aporta información y cada sombra destaca solo una superficie prevista?
- [ ] ¿Los azules de marca cumplen contraste mínimo (**4.5:1** texto, **3:1** foco/iconos/bordes) tanto en claro como en oscuro?
- [ ] ¿Se mantienen legibles nombres largos de pruebas, URLs, selectores, archivos y estados sin desbordamiento horizontal?
- [ ] ¿Los modales, `Sheet`, listas y formularios se pueden recorrer con teclado, con foco visible y cierre con `Escape`?
- [ ] ¿Las notificaciones (`Sonner`) y el tour (`driver.js`) se ven correctos en modo claro y oscuro?
- [ ] ¿La vista responde bien tanto en ventanas estrechas como en escritorio sin superposiciones?
