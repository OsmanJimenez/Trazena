# Trazena — Validación, Métricas y Trazabilidad

## 1. Línea base vs Resultados obtenidos

| Métrica | Línea base (antes) | Resultado actual | Estado |
|---|---|---|---|
| **Inicio contenido escritorio `1440×900` (Lectura)** | `top: 673 px` (25 % visible) | `top: 169 px` (81 % visible) | Verificado en Playwright |
| **Inicio contenido móvil `390×844` (Lectura)** | `top: 1005 px` (0 % visible) | `top: 144 px` (83 % visible) | Verificado en Playwright |
| **Altura toolbar en móvil `390×844` (Edición)** | `303 px` | `43 px` (−85.8 %) | Verificado en Playwright |
| **Altura toolbar en lectura** | `64 px` / `303 px` | `0 px` (oculta) | Verificado en Playwright |
| **Ancho workspace `1440` / `2560` (wide + sin sidebar)** | `820 px` rígido | `1103 px` / `2493 px` fluido | Verificado en Playwright |
| **Overflow horizontal (`320` a `2560 px`)** | `false` (con recortes en topbar móvil) | `false` sin recortes en topbar ni contenido | Verificado en Playwright |

---

## 2. Matriz de trazabilidad

| Problema | Decisión | Implementación | Validación |
|---|---|---|---|
| Toolbar móvil de 303 px y contenido oculto | Toolbar compacta 1 fila + drawer + `visualViewport` + modo lectura sin toolbar | `page-editor-toolbar.component.ts`, `page-editor.component.ts`, `page-view.component.ts` | Playwright `320×568`, `390×844`, `1440×900` |
| Título duplicado en lectura | Suprimir visualmente primer `<h1>` en preview si coincide con `page.title` (sin mutar Markdown) | `page-editor.component.ts`, `page-view.component.ts` | Playwright lectura/edición |
| Inicio en 1 columna con rutas técnicas y sin captura rápida | Grid 2 columnas por prioridad, CTA `+ Nueva página` y breadcrumbs legibles | `home-dashboard.component.ts` | Playwright `1440×900` y `390×844` |
| Sidebar mezclando niveles de IA | Separación en Navegación primaria, Ámbito de organización, Herramientas y Sistema | `app-shell.component.ts` | Playwright claro/oscuro y móvil |
| Jerga técnica (`Outbox`, `Local-First`) en UI | Lenguaje orientado a tarea diferenciando guardado local vs pendiente de sincronizar | `app-shell.component.ts`, `home-dashboard.component.ts` | Revisión UI + Playwright |
| Búsqueda técnica débil (`camelCase`, código, escaneo `O(N)`, sin persistencia de índice ni búsqueda en lectura) | Tokenizador técnico + snapshot MiniSearch en IndexedDB `meta` + filtros de ámbito en `Ctrl+K` + salto directo a encabezado + búsqueda interna en modo lectura + seguimiento de encabezado activo en TOC + bloqueo de binarios al pegar | `search-tokenizer.util.ts`, `search-engine.service.ts`, `quick-search-dialog.component.ts`, `page-view.component.ts`, `page-editor.component.ts`, `page-knowledge-panel.component.ts`, `notion-paste.util.ts` | `node --test` (12 consultas técnicas + round-trip JSON), benchmark 100–10k docs, Playwright `1440×900` y `390×844` |

---

## 3. Criterios de aceptación y limitaciones conocidas

- [x] El workspace recupera el espacio al cerrar el sidebar y paneles contextuales.
- [x] Lectura y edición están claramente diferenciadas; la toolbar no aparece en lectura.
- [x] No se muestran títulos duplicados en lectura sin alterar el Markdown guardado.
- [x] Los estados de guardado local y sincronización manual son comprensibles y no se altera la autenticación Identra.
- [x] Compilación (`npm run typecheck` y `npm run build`) exitosa sin errores ni servicios pagos.
- **Limitación no verificada en headless:** el desplazamiento real del teclado virtual nativo de iOS/Android está soportado vía `window.visualViewport` + `env(safe-area-inset-bottom)`, pero requiere validación final en dispositivo táctil físico.

## 4. Roadmap de evolución posterior

1. **Bubble Menu flotante sobre selección en Tiptap** para formato rápido sin subir a la toolbar.
2. **Menú `/` posicionado dinámicamente junto al caret** (`coordsAtPos`).
3. **Pruebas E2E automatizadas en CI** (Playwright) para regresión visual y de flujos críticos.
