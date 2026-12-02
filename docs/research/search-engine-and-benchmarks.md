# Trazena — Investigación Especializada del Buscador y Benchmarks Reales

> **Fecha de ejecución:** 2026-12-02 · **Entorno:** Node.js `v24.22.1` sobre `minisearch@7.2.0` (paquete real instalado en `Trazena/node_modules`).

---

## 1. Diagnóstico del buscador actual de Trazena

Inspección directa de [search-engine.service.ts](file:///c:/Users/osman/OneDrive/Documentos/Projectos/Trazena/apps/web/src/app/core/search/search-engine.service.ts) y [quick-search-dialog.component.ts](file:///c:/Users/osman/OneDrive/Documentos/Projectos/Trazena/apps/web/src/app/features/search/quick-search-dialog.component.ts):

Trazena **ya cuenta con un motor full-text local-first basado en `MiniSearch` (`v7.2.0`, MIT, 0 dependencias)** que opera 100 % offline sobre IndexedDB con plegado de acentos en español, pesos por campo (`title: 5`, `headings: 3.2`, `tagsText: 2.8`, `markdown: 1`), búsqueda por prefijo y fuzzy (`0.2`).

Sin embargo, la auditoría del código real detectó **5 cuellos de botella concretos**:

1. **Tokenización insuficiente para identificadores técnicos (`lines 86–93`):** el tokenizador por defecto no divide `camelCase` (`verifyIdentraAccessToken`), `PascalCase`, `snake_case` ni rutas `/api/v1/auth/refresh`. Buscar `"Identra"` dentro de `verifyIdentraAccessToken` produce **0 hits exactos** en MiniSearch.
2. **Escaneo lineal O(N) en cada pulsación de tecla (`lines 208–228`):** tras consultar MiniSearch, `executeExplorerQuery()` recorre **todas** las páginas no coincidentes ejecutando `normalizeTerm(md).includes(normQ)` sobre el Markdown completo. Esto degrada la latencia linealmente al crecer la biblioteca.
3. **Índice no persistido y construido en el hilo principal (`lines 118–130`):** `rebuildIndex()` reconstruye todo el índice desde cero en cada recarga bloqueando el main thread (a 10.000 docs supera 1 segundo).
4. **Snippets eliminan bloques de código (`line 453`):** `.replace(/```[\s\S]*?```/g, ' ')` borra los bloques de código antes de generar el extracto, ocultando coincidencias en código, comandos o errores.
5. **Sin salto directo a encabezado coincidente:** `EnrichedSearchResult` ya calcula `matchedHeading`, pero `QuickSearchDialogComponent` abre la página siempre al inicio sin desplazar a la sección encontrada.

---

## 2. Comparativa de librerías gratuitas de búsqueda frontend

| Librería | Licencia | Deps | Full-Text BM25 | Fuzzy | Incremental | Serialización JSON | Veredicto para Trazena |
|---|---|---|---|---|---|---|---|
| **MiniSearch** *(instalada `v7.2.0`)* | MIT | 0 | Sí | Sí | Sí (`add`/`discard`) | Sí (`loadJSON`) | **SELECCIONADA (conservar y optimizar).** Cero dependencias nuevas, excelente relevancia y serialización nativa. |
| **FlexSearch** | Apache-2.0 | 0 | Parcial (contextual) | Limitado | Sí | Exportación manual | **Descartada:** mayor complejidad de configuración y menor claridad en ranking BM25 + fuzzy en español sin necesidad demostrada hasta >25k docs. |
| **Orama** | Apache-2.0 | 0 | Sí + Vector | Sí | Sí | Sí | **Descartada:** bundle más pesado y capacidades vectoriales/AI fuera del alcance de Trazena. |
| **uFuzzy** | MIT | 0 | No (filtro de strings) | Muy rápido | N/A | N/A | **Descartada como motor principal:** no indexa cuerpo extenso; innecesaria mientras MiniSearch cubra títulos en <1 ms. |
| **Fuse.js** | Apache-2.0 | 0 | No (escaneo lineal) | Sí | No | No | **Descartada:** O(N) sobre texto largo; inviable con 5.000–10.000 papers. |
| **Pagefind** | MIT | Binario build | Sí | Sí | No (estático en build) | Estático | **Descartada:** incompatible con contenido dinámico editable offline en IndexedDB. |
| **SQLite FTS5 WASM** | Dominio público | WASM (~1 MB+) | Excelente | Limitado | Sí | Archivo SQLite | **Pospuesta:** peso WASM y complejidad de persistencia OPFS innecesarios frente a MiniSearch para <25.000 documentos personales. |

---

## 3. Resultados de benchmarks reales (100 a 10.000 documentos técnicos)

Script reproducible ejecutado con documentos sintéticos mixtos (español + inglés, `camelCase`, `snake_case`, `kebab-case`, endpoints `/api/v1/...`, bloques de código y consultas con errores tipográficos):

| Corpus | Build actual | Latencia actual p50 / p95 *(con scan O(N))* | Recall `camelCase` actual | Build optimizado *(tokenizador técnico)* | Upsert 1 doc | Latencia optimizada p50 / p95 *(sin scan O(N))* | Recall `camelCase` optimizado | Tamaño índice JSON | Carga `loadJSON` |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **100 docs** | `25.5 ms` | `1.77 / 4.14 ms` | `0 / 13` (0 %) | `22.9 ms` | `0.79 ms` | **`0.59 / 2.09 ms`** | **`13 / 13` (100 %)** | `0.07 MB` | `4.8 ms` |
| **1.000 docs** | `121.6 ms` | `7.32 / 9.23 ms` | `0 / 125` (0 %) | `223.4 ms` | `0.54 ms` | **`1.09 / 4.13 ms`** | **`125 / 125` (100 %)** | `0.78 MB` | `20.3 ms` |
| **5.000 docs** | `539.4 ms` | `22.68 / 23.87 ms` | `0 / 625` (0 %) | `924.5 ms` | `0.25 ms` | **`4.18 / 11.48 ms`** | **`625 / 625` (100 %)** | `4.29 MB` | `85.4 ms` |
| **10.000 docs** | `1109.6 ms` | `48.06 / 53.32 ms` | `0 / 1250` (0 %) | `1892.1 ms` | `0.22 ms` | **`9.18 / 23.83 ms`** | **`1250 / 1250` (100 %)** | `8.68 MB` | `199.2 ms` |

### Conclusiones verificadas del experimento
1. **5.2× menor latencia de búsqueda** a 10.000 documentos (`48.06 ms → 9.18 ms` p50) simplemente eliminando el escaneo lineal O(N) por pulsación.
2. **Recall técnico de 0 % → 100 %** en subtokens `camelCase`/`snake_case`/`kebab-case` mediante un tokenizador personalizado de ~20 líneas.
3. **9.5× menor tiempo de arranque en frío** a 10.000 documentos (`1892 ms → 199 ms`) persistiendo el índice derivado como JSON en IndexedDB (`8.68 MB` locales, `0 bytes` en Cloudflare D1) y reconstruyéndolo solo si cambia la versión del esquema del índice.
4. **Actualización incremental instantánea** (`0.22–0.79 ms` por página editada), manteniendo el índice derivado siempre sincronizado tras ediciones, movimientos, restauraciones o `syncNow()`.
5. **Web Worker opcional** solo recomendado si la biblioteca supera los `2.000–5.000` documentos para que un `rebuildIndex()` completo nunca bloquee la UI.
