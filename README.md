# Trazena

> **Plataforma web local-first de gestión del conocimiento y documentación jerárquica.**

[![Live App](https://img.shields.io/badge/Demo-GitHub%20Pages-10B981?logo=githubpages&logoColor=white)](https://osmanjimenez.github.io/Trazena/)
[![Angular](https://img.shields.io/badge/Angular-22-dd0031?logo=angular)](https://angular.dev/)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20D1-F38020?logo=cloudflare&logoColor=white)](https://workers.cloudflare.com/)
[![Design System](https://img.shields.io/badge/Design%20System-Atralume-8B5CF6)](https://atralume.osmanjimenez.dev/)
[![Auth](https://img.shields.io/badge/Auth-Identra%20Ed25519-0EA5E9)](https://github.com/OsmanJimenez/identra)

**Trazena** organiza tu base de conocimiento en una jerarquía clara (**Organización → Espacio → Página → Subpáginas recursivas → Markdown**) con edición enriquecida mediante **TipTap**, persistencia **local-first en IndexedDB** y sincronización opcional en la nube sobre **Cloudflare Workers + D1 (SQLite + FTS5)** con costo **USD 0/mes**.

---

## Tabla de contenidos

- [Características principales](#características-principales)
- [Arquitectura del monorepo](#arquitectura-del-monorepo)
- [Stack tecnológico](#stack-tecnológico)
- [Integración con Atralume e Identra](#integración-con-atralume-e-identra)
- [Desarrollo local](#desarrollo-local)
- [Scripts disponibles](#scripts-disponibles)
- [Despliegue en producción (USD 0)](#despliegue-en-producción-usd-0)
- [Documentación](#documentación)
- [Autor](#autor)

---

## Características principales

- **Estructura jerárquica recursiva:** organiza el conocimiento por organizaciones, espacios y árboles ilimitados de páginas y subpáginas con prevención de ciclos y validación de slugs (`@trazena/shared`).
- **Editor enriquecido TipTap + Markdown:** soporte para bloques de código con resaltado (`highlight.js` / `lowlight`), tablas, listas de tareas, **diagramas Mermaid** y **fórmulas matemáticas KaTeX**.
- **Almacenamiento local-first en IndexedDB:** bóveda local instantánea (nunca usa `localStorage` para documentos Markdown) con soporte PWA offline y sincronización opcional hacia Cloudflare D1.
- **Búsqueda y descubrimiento:** búsqueda local rápida con `MiniSearch` y búsqueda full-text **FTS5** en Cloudflare D1.
- **Flujos de productividad del conocimiento:** notas diarias por calendario, biblioteca de plantillas reutilizables, recordatorios de revisión y panel de **Salud del conocimiento** (detección de enlaces rotos y páginas huérfanas).
- **Exportación portable:** exportación de documentos a PDF (`jsPDF`) y paquetes comprimidos (`JSZip`).

---

## Arquitectura del monorepo

```text
Trazena/
├── packages/
│   └── shared/         # @trazena/shared: modelos de dominio, contratos API, slugs, ciclos y árbol
├── apps/
│   ├── api/            # @trazena/api: Cloudflare Worker + Hono + Zod + Cloudflare D1 (SQLite + FTS5)
│   └── web/            # @trazena/web: Angular 22 + @osmanjimenez/atralume + TipTap + IndexedDB + PWA
├── docs/               # Documentación técnica y operativa
├── qa/                 # Recursos de verificación y QA
└── .github/workflows/  # CI/CD: deploy-api.yml y deploy-pages.yml
```

---

## Stack tecnológico

| Capa | Tecnologías |
| --- | --- |
| **Frontend** | Angular 22, TypeScript 6, `@osmanjimenez/atralume`, Taiga UI 5, Angular Service Worker (PWA) |
| **Editor & Render** | TipTap 3 (`StarterKit`, tablas, checklists, `code-block-lowlight`), `tiptap-markdown`, `marked`, `mermaid`, `katex`, `dompurify` |
| **Búsqueda & Exportación** | `minisearch`, IndexedDB, `jspdf`, `jszip` |
| **Backend & Datos** | Cloudflare Workers, Hono, Zod, Cloudflare D1 (SQLite + FTS5) |
| **Identidad** | Identra (verificación asimétrica JWT Ed25519 vía JWKS) |

---

## Integración con Atralume e Identra

- **Design System ([`@osmanjimenez/atralume`](https://www.npmjs.com/package/@osmanjimenez/atralume)):** consumido directamente desde npm para compilación reproducible en CI. Reutiliza tokens DTCG, temas `light` / `dark` / `system` y componentes base (`AtralumeButton`, `AtralumeIconButton`, `AtralumeIcon`, `AtralumeCard`, `AtralumeBreadcrumbs`, `AtralumeEmptyState`, `AtralumeSnackbar`). Los modelos y componentes de dominio (`Organization`, `Workspace`, `Page`) permanecen encapsulados en `apps/web` y `packages/shared`.
- **Autenticación ([Identra](https://github.com/OsmanJimenez/identra)):** el Worker (`apps/api`) valida Access Tokens JWT Ed25519 emitidos por `https://identra-api.osmanjimenez.dev` contra su endpoint JWKS y aplica autorización por pertenencia en D1.

---

## Desarrollo local

### Prerrequisitos

- **Node.js** `>= 24.0.0`
- **npm** `>= 11.0.0`

### Ejecutar el frontend

```bash
git clone https://github.com/OsmanJimenez/Trazena.git
cd Trazena
npm install
npm run build:shared
npm run dev:web        # http://localhost:4315
```

### Ejecutar la API con Cloudflare D1 local

```bash
npm run db:migrate:local
npm run dev:api        # http://127.0.0.1:8787
```

---

## Scripts disponibles

| Comando | Descripción |
| --- | --- |
| `npm run dev:web` | Inicia el frontend Angular en `http://localhost:4315` |
| `npm run dev:api` | Inicia el Cloudflare Worker con Wrangler en modo local |
| `npm run build` | Compila `@trazena/shared`, `@trazena/web` y verifica `@trazena/api` |
| `npm run typecheck` | Verificación estricta de TypeScript en todo el monorepo |
| `npm run db:migrate:local` | Aplica migraciones D1 en base local |
| `npm run db:migrate:remote` | Aplica migraciones D1 en producción |

---

## Despliegue en producción (USD 0)

Trazena opera estrictamente dentro de las **capas gratuitas**:

1. **Cloudflare Workers + D1 (`trazena-api.osmanjimenez.dev`):**
   - Configura `database_id`, `OWNER_EMAIL`, `IDENTRA_ISSUER`, `IDENTRA_JWKS_URL` y `IDENTRA_AUDIENCE` en `apps/api/wrangler.toml`.
   - Ejecuta `npm run db:migrate:remote` y despliega vía `.github/workflows/deploy-api.yml` o `npm --workspace=@trazena/api run deploy`.
2. **GitHub Pages (`https://osmanjimenez.github.io/Trazena/`):**
   - El workflow `.github/workflows/deploy-pages.yml` compila y publica automáticamente.
   - *Nota sobre rutas profundas:* GitHub Pages puede devolver inicialmente HTTP `404` al abrir enlaces profundos directos antes de que `public/404.html` e `index.html` restauren la ruta canónica mediante History API.

---

## Documentación

Consulta las guías y documentos técnicos en [`docs/`](docs/).

---

## Autor

**Osman Armando Jimenez Cortes**  
[Portafolio](https://osmanjimenez.com/) · [GitHub](https://github.com/OsmanJimenez)
