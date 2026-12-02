# Trazena — Catálogo de Librerías Gratuitas y Evaluación de Costos Cloudflare (USD 0)

> **Fecha de verificación:** 2026-12-02 · **Política obligatoria:** USD 0 permanente, sin servicios pagos ni almacenamiento de binarios.

---

## 1. Límites oficiales vigentes de Cloudflare Free Tier (verificados 2026-12-02)

| Servicio | Recurso | Límite oficial capa gratuita | Uso estimado de Trazena (1 usuario, hasta 10.000 papers) | Margen |
|---|---|---|---|---|
| **Cloudflare Workers Free** | Solicitudes / día | `100.000 req/día` | `< 500 req/día` (sincronización manual + auth) | > 99.5 % libre |
| **Cloudflare Workers Free** | CPU / invocación | `10 ms CPU` | `< 3 ms CPU` (verificación JWKS cacheada + queries D1 indexadas) | Seguro |
| **Cloudflare Workers Free** | Memoria por isolate | `128 MB` | `< 20 MB` | Seguro |
| **Cloudflare D1 Free** | Almacenamiento total | `5 GB` cuenta / `500 MB` por DB | ~`40–80 MB` para 10.000 papers de texto (4–8 KB promedio + historial 3 rev.) | > 84 % libre |
| **Cloudflare D1 Free** | Lecturas de filas / día | `5.000.000 filas/día` | `< 10.000 filas/día` (pull incremental por cursor) | > 99.8 % libre |
| **Cloudflare D1 Free** | Escrituras de filas / día | `100.000 filas/día` | `< 500 filas/día` (push consolidado en Outbox) | > 99.5 % libre |
| **GitHub Pages** | Hosting estático PWA | Gratuito (repo público) | ~`1 MB` inicial + chunks lazy | USD 0 |

### Impacto de las propuestas recomendadas en Cloudflare
- **Optimización del buscador frontend (MiniSearch + tokenizador técnico + snapshot en IndexedDB):** `0` tablas nuevas en D1, `0` columnas nuevas, `0` bytes remotos, `0` lecturas/escrituras D1, `0` peticiones al Worker por búsqueda.
- **Mejoras de navegación documental (salto a encabezado desde `Ctrl+K`, plegado de secciones, diff local de historial):** `100 %` procesado en el navegador sobre Markdown ya almacenado; impacto remoto = `0`.

---

## 2. Catálogo de librerías open source y APIs nativas evaluadas

| Herramienta | Licencia | Estado / Trazena | Propósito | Compatibilidad Angular/Offline | Decisión |
|---|---|---|---|---|---|
| **MiniSearch** (`^7.2.0`) | MIT | **Ya instalada** | Motor full-text + fuzzy local-first | 100 % | **Conservar y potenciar** (tokenizador técnico + persistencia IDB). |
| **Tiptap 3** (`^3.35.0`) + `tiptap-markdown` | MIT (core y extensiones usadas) | **Ya instalada** | Editor visual WYSIWYG ↔ Markdown | 100 % | **Conservar.** Precaución: no añadir extensiones Tiptap Pro (comerciales). |
| **DOMPurify** (`^3.2.5`) | Apache-2.0 / MPL-2.0 | **Ya instalada** | Sanitización HTML XSS-safe en lectura | 100 % | **Conservar.** |
| **highlight.js** (`^11.11.1`) + **lowlight** | BSD-3 / MIT | **Ya instalada** | Resaltado de sintaxis en bloques de código | 100 % | **Conservar.** (Shiki descartada por mayor peso de gramáticas/WASM sin beneficio crítico). |
| **marked** (`^15.0.11`) | MIT | **Ya instalada** | Renderizado Markdown rápido en lectura | 100 % | **Conservar.** (Migrar a `unified`/`remark`/`rehype` agrega complejidad y bundle sin resolver un dolor real actual). |
| **Mermaid** (`^12.3.0`) + **KaTeX** (`^0.19.1`) | MIT | **Ya instaladas** | Diagramas textuales y fórmulas offline | 100 % (lazy) | **Conservar** en carga diferida. |
| **JSZip** (`^3.10.2`) + **jsPDF** (`^4.2.1`) | MIT | **Ya instaladas** | Exportación ZIP/Markdown/PDF local | 100 % (lazy) | **Conservar.** |
| **Angular CDK** (`^22.2.4`) | MIT | **Ya instalada** | Virtual scroll, overlays, a11y, focus trap | 100 % | **Reutilizar** si el árbol o explorador supera ~1.000 elementos visibles. |
| **diff** (`jsdiff`) | BSD-3 | No instalada | Comparación línea/palabra en historial | 100 % (~15 KB) | **Evaluar solo si** el diff actual de `PageHistoryPanelComponent` resulta insuficiente (o resolver con LCS ligero propio de ~40 líneas sin dependencia). |
| **Web Workers / VisualViewport / IntersectionObserver / Clipboard API / Web Crypto** | Estándar Web (nativo) | **Nativas del navegador** | Indexación en background, teclado móvil, TOC activo, copiado, hashing | 100 % (0 KB bundle) | **Priorizar siempre** sobre paquetes externos. |
| **FlexSearch / Orama / Fuse.js / uFuzzy / Pagefind** | MIT / Apache-2.0 | No instaladas | Motores de búsqueda alternativos | Variada | **Descartadas:** MiniSearch ya instalada supera los requisitos tras optimizar tokenización y quitar scan O(N). |
| **Shiki / Turndown / Comlink / fflate** | MIT | No instaladas | Syntax highlighting, HTML→MD, Worker RPC, ZIP | 100 % | **Descartadas:** duplican capacidades ya cubiertas por `highlight.js`, `notion-paste.util.ts`, `Worker` nativo y `JSZip`. |
