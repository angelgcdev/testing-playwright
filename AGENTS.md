<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

---

# Directrices del Proyecto "Testora"

Guía de referencia obligatoria para asistentes de IA y desarrolladores antes de inspeccionar, diseñar, construir o refactorizar código en este repositorio.

---

## 1. Visión y Stack Tecnológico

- **Proyecto:** **Testora** (`testing-playwright`) — aplicación local y personal para grabar, editar, organizar y ejecutar pruebas web E2E con Playwright.
- **Stack Principal:**
  - **Web / API:** Next.js 16 (App Router) + React 19 + TypeScript + Zod.
  - **Estilos y UI:** Tailwind CSS v4 + Radix UI + Lucide React + Sonner + driver.js + `app/globals.css`.
  - **Base de datos:** MySQL + Prisma (`Project` y `Job`).
  - **Motor de pruebas:** Worker Node ([worker.cjs](worker.cjs), [start.cjs](start.cjs)) + Playwright (`chromium`, `firefox`, `webkit`) + `@faker-js/faker` (locale `es`).

---

## 2. Reglas de Negocio y Seguridad

1. **Solo uso local:**
   - Panel y motor corren en el mismo equipo en `127.0.0.1:3000`, sin cuentas de acceso. No exponer el servidor a la red y mantener la aplicación bajo prueba en otro puerto.
   - Los endpoints validan origen/host local antes de procesar peticiones.
2. **Persistencia versionada y snapshots:**
   - Prisma mantiene dos tablas: `Project` (entornos, casos, flujos, archivos y ajustes en JSON con control optimista por `version`) y `Job` (snapshot inmutable de configuración al iniciar y resultados).
   - Al modificar `Project`, respetar siempre el chequeo de `version` para evitar sobrescrituras entre pestañas.
3. **Credenciales y privacidad:**
   - Las contraseñas de entorno se cifran con AES-256-GCM usando `.testora/credentials.key`. Nunca guardarlas en texto plano ni exponerlas en listados.
   - `{{SECRET_PASSWORD}}` solo se rellena en campos `input[type="password"]` del mismo origen del entorno, y desactiva las trazas (`trace: false`) durante esa ejecución.
   - No compartir ni subir `.env`, `.testora/` ni `storage/`.
4. **Grabación, archivos y retención:**
   - Cada proyecto permite un solo borrador pendiente de grabación a la vez. La navegación está limitada al origen del entorno activo.
   - Los archivos de prueba viven en `storage/uploads/<projectId>/` (límite de 25 MB) y no se eliminan con la política de retención de evidencias (`retention`), que solo limpia `storage/` para ejecuciones pasadas.
5. **Historial heredado:**
   - El módulo de **Grupos** (`suites`) fue retirado de la UI, API y worker; solo se conserva el ícono para `j.kind === "suites"` en `features/dashboard/dashboard.tsx` para visualizar tareas históricas existentes en MySQL.

---

## 3. Documentación de Referencia

Antes de reorganizar carpetas, dividir módulos o crear nuevos endpoints, consulta:

| Documento | Ubicación | Qué contiene |
| :--- | :--- | :--- |
| **Arquitectura recomendada** | [docs/arquitectura-recomendada.md](docs/arquitectura-recomendada.md) | Estructura *feature-based*, separación cliente/servidor/compartido y criterio sobre POM. |
| **Uso y operación** | [README.md](README.md) | Flujos de grabación, datos aleatorios, entornos, archivos, instalación y seguridad. |

---

## 4. Estándares de Código y Buenas Prácticas

### Principio General: Código Autodocumentado
- **Legibilidad por encima de comentarios:** Usar nombres descriptivos en componentes, hooks, servicios, variables y props. Reservar comentarios solo para explicar el *porqué* de una decisión no obvia, nunca el *qué*.
- **Orquestación clara:** Evitar handlers o componentes monolíticos con bloques numerados (`// 1.`, `// 2.`). La función o componente principal debe leerse como un resumen de alto nivel, delegando subpasos complejos a helpers, servicios o hooks bien nombrados.
- **Pragmatismo:** Dividir solo cuando aporte claridad real; no sobre-fragmentar en micro-funciones o micro-archivos innecesarios.

### Principio KISS y Arquitectura Proporcionada
- Priorizar siempre la solución más simple, directa y legible por encima de código rebuscado.
- Preferir funciones cortas con una sola responsabilidad y poca anidación (*early returns*).
- Pasar a cada función o componente solo los datos que realmente necesita.
- Evitar transformaciones complejas anidadas dentro de llamadas; separarlas en variables claras.
- No agregar abstracciones, capas ni patrones especulativos para casos que no existen en el proyecto (aplicar *feature-based* sin sobreingeniería).

### Evitar validaciones redundantes y código innecesario
- Validar datos externos en el punto de entrada (Route Handlers con Zod y entradas del worker). El código interno que ya recibe datos validados puede confiar en esas garantías.
- Comprobar cada regla de negocio en el punto del flujo donde exista la información necesaria, apoyándose en las restricciones de almacenamiento y `version` optimista.
- No dejar código muerto, exports sin consumidores, estilos sin usar ni fallbacks obsoletos sin justificación.

### Frontera Cliente / Servidor en Next.js
- Nunca importar Prisma, `fs`, `.testora/credentials.key` ni módulos `.cjs` de Playwright desde Client Components.
- Los Route Handlers de `app/api/` deben mantenerse delgados: validar entrada, delegar la lógica y devolver la respuesta HTTP.

---

## 5. Verificación al Realizar Cambios

- TypeScript estricto (incluye código sin usar): `npx tsc --noEmit --incremental false --noUnusedLocals --noUnusedParameters`
- Compilación de producción: `npm run build`
- Pruebas E2E (con Testora activo en el puerto `3000`): `npm test`
- Si se modifica [worker.cjs](worker.cjs) o algún módulo `server/engine/*.cjs` / `shared/value-sources.cjs` usado por el worker, reiniciar `npm run dev` para que cargue el nuevo código.
