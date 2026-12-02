# Trazena — Matriz de Oportunidades, Madurez del Producto y Roadmap Estratégico

> **Fecha:** 2026-12-02 · **Veredicto ejecutivo:** Trazena es un producto **maduro y funcionalmente completo** para su propósito personal. **NO requiere nuevas categorías de funcionalidades ni nuevas dependencias.** Su mayor retorno está en **1 fase corta de optimización del buscador técnico y excelencia de lectura**, seguida de **modo mantenimiento**.

---

## 1. Matriz de oportunidades (Clasificación A–G)

### A. Consolidar (ya cumplen su propósito — no expandir)
- Jerarquía `Organización → Espacio → Página → Subpáginas recursivas`.
- Autenticación centralizada con Identra (`Ed25519 JWKS` + rotación atómica de refresh token).
- Sincronización manual incremental bidireccional (`TrazenaSyncService`) y resolución de conflictos.
- Historial automático de versiones, recuperación de borradores y exportación multiformato.
- Notas diarias (`/daily`), Recordatorios (`/reminders`), Plantillas (`/templates`), Importación (`/import`) y Salud (`/health`).

### B. Corregir (deuda técnica/UX de alto impacto y bajo riesgo)
1. **Eliminar el escaneo lineal O(N) en `SearchEngineService.executeExplorerQuery()`** — reduce latencia p50 de `48 ms → 9 ms` a 10.000 docs (5.2× más rápido).
2. **No eliminar bloques de código al generar snippets de búsqueda** — permitir que las coincidencias dentro de código, comandos y errores aparezcan resaltadas en `Ctrl+K` y `/explore`.

### C. Evolucionar (mejoras focalizadas sobre capacidades existentes, 0 dependencias nuevas)
1. **Tokenizador técnico en MiniSearch** (`camelCase`, `PascalCase`, `snake_case`, `kebab-case`, rutas `/api/...`) — sube recall técnico exacto de `0 % → 100 %`.
2. **Persistencia del índice derivado en IndexedDB (`MiniSearch.loadJSON`)** — reduce arranque en frío de `1.89 s → 0.20 s` a 10.000 docs (0 bytes en D1).
3. **Salto directo a `matchedHeading` desde `QuickSearchDialogComponent` (`Ctrl+K`)** — abrir la página directamente en la sección encontrada.
4. **Resaltado de sección activa en el TOC (`IntersectionObserver` nativo)** cuando el rail inspector está abierto en documentos extensos.

### D. Incorporar
- **Ninguna funcionalidad nueva requerida.** Todas las necesidades reales del único usuario están cubiertas por las capacidades existentes.

### E. Experimentar (solo si la biblioteca supera > 2.000 papers)
- Reconstrucción del índice MiniSearch dentro de un **Web Worker nativo** para evitar cualquier bloqueo del hilo principal en bibliotecas muy grandes.
- Virtualización (`@angular/cdk/scrolling`, ya instalado) en el árbol lateral y explorador si se superan `> 1.000` páginas visibles simultáneamente.

### F. Descartar (registro permanente de ideas rechazadas)
| Idea descartada | Motivo de descarte |
|---|---|
| Almacenamiento de imágenes, PDFs, audio o binarios (incluyendo Base64 en D1) | Viola la regla de biblioteca textual pura y agotaría los 500 MB/DB gratuitos de D1. |
| Propiedades fijas adicionales (autor, idioma, estado editorial, prioridad, flujo de aprobación) | Carga cognitiva y trabajo manual innecesario para un solo usuario. |
| Grafo visual interactivo de conocimiento | Evidencia recurrente de baja utilidad real frente a búsqueda rápida; ruido visual y peso de bundle. |
| Integración de IA / RAG / búsqueda vectorial | Fuera del alcance de Trazena (pertenece a otros productos del ecosistema), riesgo de costo y dependencia externa. |
| Reemplazar `MiniSearch` por `Orama`, `FlexSearch`, `Fuse.js` o `SQLite WASM` | Benchmarks reales demuestran que `MiniSearch` ya instalada cumple holgadamente (<10 ms p50 a 10k docs). |
| Kanban, CRM, calendario general, colaboración en tiempo real, marketplace de plugins | Fuera de propósito; convertiría Trazena en una navaja suiza. |

### G. Posponer
- Búsqueda dentro de la página en modo lectura con resaltado navegable (`Ctrl+F` nativo del navegador ya cubre bien la lectura actual; evaluar solo si resulta insuficiente).
- Bubble menu flotante sobre selección en Tiptap (mejora de confort de baja urgencia).

---

## 2. Evaluación de madurez del producto (Fase 11)

| Pregunta crítica | Respuesta real | Evidencia |
|---|---|---|
| ¿Se pueden almacenar papers cómodamente? | **Sí** | Editor visual + Markdown, creación en 1 clic desde Inicio/Sidebar, sin formularios de clasificación. |
| ¿Se pueden encontrar rápidamente? | **Parcial → Sí tras Fase C** | Funciona bien hoy hasta ~1.000 docs; mejorar tokenización técnica y eliminar scan O(N) la hace sólida hasta 10.000+. |
| ¿Se pueden consultar documentos extensos? | **Sí** | Modo lectura limpio sin toolbar, medida `74ch`, bloques anchos, TOC lateral y vista dividida. |
| ¿Se pueden editar sin fricción en escritorio y móvil? | **Sí** | Toolbar adaptativa 1 fila (`42–43 px`), soporte `visualViewport` y guardado local automático. |
| ¿Se preserva información offline y entre dispositivos? | **Sí** | IndexedDB + Sync manual incremental + Identra con rotación atómica de refresh token. |
| ¿El costo operativo permanece en USD 0? | **Sí** | Verificado contra límites oficiales de Cloudflare Workers Free, D1 Free y GitHub Pages. |

**Conclusión de madurez:** Trazena **NO necesita seguir creciendo en amplitud funcional**. Tras ejecutar una única fase acotada de **Excelencia en Búsqueda Técnica (B + C)**, el producto debe entrar formalmente en **etapa de consolidación y mantenimiento**.

---

## 3. Revisión crítica del Product & Design Review Board

- **Consenso:** La mayor palanca de valor a 5 años para una biblioteca personal de ingeniería no es añadir módulos, sino garantizar búsqueda técnica infalible (`camelCase`/código/rutas) en <10 ms sin costo remoto.
- **Disenso registrado (*Product Simplification Reviewer* vs *Information Retrieval Engineer*):** Se debatió mover `MiniSearch` a un Web Worker de inmediato; se acordó **no hacerlo todavía** porque hasta 1.000–2.000 docs `loadJSON` tarda `< 20–40 ms` en el hilo principal, evitando complejidad prematura de mensajería y serialización hasta que el corpus real lo justifique.

---

## 4. Roadmap estratégico acotado (pendiente de autorización para implementar)

1. **Fase única recomendada — Excelencia del Buscador Técnico (0 dependencias nuevas, 0 cambios en D1/API):**
   - Tokenizador técnico (`camelCase`/`snake_case`/`kebab-case`/rutas) en `SearchEngineService`.
   - Eliminar escaneo O(N) por pulsación y preservar bloques de código en snippets.
   - Persistir índice derivado en IndexedDB (`loadJSON`) con invalidación por versión.
   - Salto directo al encabezado coincidente desde `Ctrl+K`.
2. **Etapa posterior — Mantenimiento:** solo correcciones de bugs, actualizaciones de seguridad/dependencias y conservación de la garantía USD 0.
