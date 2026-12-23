# Arquitectura recomendada para Testora

Este documento resume la arquitectura recomendada para mantener el código de **Testora** (`Next.js` + `React` + `TypeScript` + `Prisma` + `Playwright`) ordenado, escalable y fácil de mantener.

---

## 1. Enfoque principal: Arquitectura _Feature-Based_

En lugar de agrupar todos los archivos por tipo técnico (`components/`, `hooks/`, `types/`), la arquitectura **feature-based** agrupa el código **por módulo o funcionalidad de negocio**.

### Estructura propuesta

```text
├── app/                          # Solo enrutamiento, layouts y Route Handlers finos
│   ├── layout.tsx
│   ├── page.tsx                  # Server Component que carga datos iniciales o delega
│   └── api/
│       ├── projects/route.ts     # Un endpoint por recurso (en lugar de un solo app/api/route.ts)
│       ├── jobs/route.ts
│       ├── recorder/route.ts
│       └── files/route.ts
│
├── features/                     # Módulos de negocio autocontenidos
│   ├── projects/                 # project-details, switcher-menu, hooks y tipos propios
│   ├── tests/                    # test-list, execution-toolbar, acciones de ejecución
│   ├── recorder/                 # recorder, estado y controles de grabación
│   ├── editor/                   # editor, step-value, execution-settings
│   ├── files/                    # files, media-preview
│   └── dashboard/                # dashboard, métricas e historial
│
├── components/                   # UI pura y reutilizable (sin lógica de negocio)
│   ├── ui/                       # button, alert, sonner, toggle-group, etc.
│   └── layout/                   # navigation, shell, encabezados
│
├── server/                       # Código exclusivo de servidor (Node / Prisma / FS / Playwright)
│   ├── db.ts                     # Cliente Prisma
│   ├── services/                 # Casos de uso / lógica de negocio (projects, jobs, files)
│   ├── repositories/             # Consultas Prisma aisladas
│   └── engine/                   # Módulos del motor Playwright (.cjs: recorder, step-locator, credentials, live-view)
│
├── shared/                       # Código seguro para cliente y servidor
│   ├── schemas/                  # Esquemas Zod para validar API y formularios
│   ├── types/                    # Tipos TypeScript compartidos (Project, Job, Step, etc.)
│   └── utils.ts                  # Helpers puros (cn, formateo, etc.)
│
├── tests/                        # Pruebas E2E propias de Testora (Playwright)
├── start.cjs                     # Arranque de la app y worker
└── worker.cjs                    # Proceso worker de ejecución
```

---

## 2. Reglas de organización y dependencias

1. **Qué va dentro de `features/<modulo>/`**
   - Todo lo que pertenece **solo** a esa funcionalidad: sus componentes, hooks propios (`use-*.ts`), tipos locales y helpers internos.
2. **Qué va en carpetas compartidas (`components/ui/`, `shared/`, `server/`)**
   - Todo lo que usan **2 o más módulos**, los componentes visuales genéricos sin lógica de negocio y el acceso a base de datos, archivos o Playwright.
3. **Evitar cruces internos entre módulos**
   - Un módulo (por ejemplo `features/tests/`) no debe importar subcomponentes internos de otro (`features/editor/step-value.tsx`). Si algo se comparte, se mueve a `components/` o `shared/`, o se expone de forma controlada desde un `index.ts` del módulo.
4. **Rutas finas en `app/api/`**
   - Los `route.ts` solo validan la entrada (por ejemplo con **Zod**), llaman a un servicio en `server/services/` y devuelven la respuesta HTTP.
5. **Frontera clara Cliente vs. Servidor**
   - Todo lo que use `prisma`, `fs`, `.testora/credentials.key` o `playwright` vive en `server/`.
   - Opcionalmente se puede usar `import "server-only"` en módulos de `server/` para evitar importaciones accidentales desde Client Components.
6. **Contratos tipados de extremo a extremo**
   - Definir los esquemas en `shared/schemas/` con **Zod** permite validar en runtime en el backend e inferir tipos TypeScript (`z.infer<typeof ...>`) para el frontend sin duplicar interfaces.

---

## 3. Principios prácticos

### Frontend
1. **Regla de las 3 ocurrencias**
   - No crear componentes compartidos por adelantado. Mantenerlos dentro de `features/<modulo>/` hasta que 2 o 3 módulos necesiten exactamente la misma pieza; recién entonces moverlos a `components/` o `shared/`.
2. **Página como orquestadora (sin límite rígido)**
   - La vista principal coordina pestañas, estado general y eventos, delegando formularios, listas y modales grandes a sus módulos. La longitud es orientativa: evitar tanto archivos monolíticos como sobre-fragmentación en piezas diminutas.
3. **Custom hooks por módulo**
   - Cuando una pantalla acumule varios `useState`/`useEffect` (polling, filtros, borradores, manejo de modales), extraer esa lógica a un hook `use-*.ts` dentro de su módulo para dejar el JSX limpio.
4. **Tipos locales vs. compartidos**
   - Reemplazar gradualmente tipos genéricos como `Row = Record<string, any>` por interfaces propias dentro de cada módulo (`types.ts`) y modelos transversales en `shared/types/`.

### Backend
5. **Route Handlers delgados + Zod fuera del handler**
   - No concentrar lógica ni validaciones extensas dentro de `route.ts`. Validar con esquemas de `shared/schemas/`, llamar a funciones simples en `server/services/<modulo>.ts` y devolver la respuesta HTTP.
   - No hace falta separar `Services` y `Actions` en dos capas distintas; funciones claras dentro del servicio del módulo son suficientes.
6. **Transacciones y respuestas consistentes**
   - Usar `db.$transaction` siempre que una operación modifique `Project` y `Job` a la vez (o requiera consistencia atómica junto con `version`).
   - Mantener un formato uniforme de errores y códigos HTTP (`400`, `404`, `409`, etc.) en todos los endpoints.

---

## 4. Checklist para nuevos módulos o refactors

- [ ] ¿Los componentes, hooks y tipos propios viven dentro de `features/<modulo>/` y no sueltos en `components/`?
- [ ] ¿Se evitó mover piezas a `shared/` o `components/` hasta que se repitan en más de un módulo?
- [ ] ¿La página principal delega listas, formularios y modales extensos sin sobre-fragmentar?
- [ ] ¿Las props y respuestas usan tipos explícitos en lugar de `Record<string, any>`?
- [ ] ¿Los `route.ts` solo validan con Zod (`shared/schemas/`), delegan en `server/services/` y devuelven respuestas/códigos consistentes?
- [ ] ¿Las operaciones que modifican `Project` y `Job` juntos usan `db.$transaction` y respetan el control de `version`?
