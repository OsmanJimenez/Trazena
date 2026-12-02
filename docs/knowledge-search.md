# Motor de Búsqueda Local-First (`SearchEngineService`)

## Arquitectura

La búsqueda de Trazena funciona **100 % en local y sin conexión** utilizando **MiniSearch** sobre el almacenamiento persistente en IndexedDB (`trazena_vault_v1`). Ninguna consulta dispara llamadas remotas ni sincronización automática (costo operativo USD 0).

- **Motor y persistencia derivada:** `apps/web/src/app/core/search/search-engine.service.ts`
- **Tokenizador técnico:** `apps/web/src/app/core/search/search-tokenizer.util.ts` (pruebas en `search-tokenizer.test.mjs`)
- **Búsqueda rápida global y contextual:** `QuickSearchDialogComponent` (`Ctrl+K` / `Cmd+K` o botón **Buscar**)
- **Búsqueda interna no destructiva en modo lectura:** `PageEditorComponent` (barra de búsqueda interna accesible desde `··· → Buscar en este documento` o al saltar desde un resultado)
- **Explorador avanzado:** `ContentExplorerComponent` (`/explore`)

## Tokenización técnica y Ranking

- **Normalización Unicode (`NFD`)** con eliminación de diacríticos para consultas en español e inglés (`"arquitectura"` ↔ `"Arquitectura"`, `"configuracion"` ↔ `"configuración"`).
- **Tokenización técnica (`technicalTokenize`):** conserva identificadores completos y además emite subtokens para `camelCase`, `PascalCase`, `snake_case`, `kebab-case`, rutas HTTP (`/api/v1/sync/push`) y códigos de error (`ERR_SYNC_CONFLICT`, `SQLITE_BUSY`).
- **Ponderación por campo:**
  - `title`: 5×
  - `headings`: 3×
  - `tags`: 2.5×
  - `properties`: 2×
  - `content`: 1×
- **Búsqueda por prefijo y tolerancia tipográfica** (`prefix: true`, `fuzzy: 0.2`) sin escaneo lineal `O(N)` sobre todo el corpus en cada pulsación (fallback únicamente si MiniSearch devuelve 0 resultados para consultas raras con puntuación literal).
- **Actualización incremental:** al guardar una página, modificar etiquetas o propiedades, `upsertPage()` actualiza el documento en el índice y programa el guardado debounced del snapshot.

## Persistencia del índice derivado y autorrecuperación

- El índice serializado de MiniSearch se guarda en el store `meta` de IndexedDB bajo la clave `trazena_search_index_v2` (esquema v2 + huella del corpus `pageCount` y `latestUpdatedAt`).
- Al iniciar la aplicación, `ensureIndex()` intenta rehidratar el índice mediante `MiniSearch.loadJSON` antes de reconstruirlo.
- Si el snapshot está ausente, corrupto o desactualizado respecto al corpus, el motor reconstruye automáticamente el índice desde las páginas locales sin modificar ningún documento. El modal de búsqueda también expone la acción **Reconstruir índice**.

## Búsqueda contextual, salto a sección y búsqueda en documento

- **Ámbito contextual (`QuickSearchScope`):** `QuickSearchDialogComponent` detecta la organización y el espacio activos desde la ruta actual y ofrece filtros de un clic (`Todo`, organización activa, espacio activo) con debounce de `100 ms` y cancelación de resultados obsoletos.
- **Salto directo a encabezado:** cuando el término coincide con un encabezado del documento, el resultado muestra la insignia `§ <Encabezado>` y navega con query params `?h=<encabezado>&q=<consulta>`, haciendo scroll suave con resaltado temporal (`.trz-heading-flash`).
- **Búsqueda interna en modo lectura:** resalta coincidencias con `<mark class="trz-find-hit">` (navegación `↑`/`↓`, `Enter`/`Shift+Enter`, `Escape` para limpiar) sin mutar el Markdown almacenado.

## Seguridad XSS y Snippets con Código

- `buildSafeSnippet()` conserva el contenido de los bloques de código (eliminando solo las cercas ` ``` `) para que fragmentos técnicos y comandos aparezcan en el extracto.
- Escapa estrictamente cualquier HTML (`&`, `<`, `>`, `"`, `'`) antes de insertar etiquetas `<mark>`.

## Rendimiento medido (MiniSearch 7.2.0, Node 24)

| Corpus | Búsqueda p50 | Búsqueda p95 | Tamaño snapshot JSON | Carga `loadJSON` | Reconstrucción completa |
|---:|---:|---:|---:|---:|---:|
| 100 docs | 0.59 ms | 2.09 ms | 0.07 MB | 4.8 ms | 19 ms |
| 1,000 docs | 1.09 ms | 4.13 ms | 0.78 MB | 20.3 ms | 185 ms |
| 5,000 docs | 4.18 ms | 11.48 ms | 4.29 MB | 85.4 ms | 930 ms |
| 10,000 docs | 9.18 ms | 23.83 ms | 8.68 MB | 199.2 ms | 1,892 ms |

## Filtros Combinables (AND / OR)

El evaluador `evaluateFilterGroup()` soporta grupos anidados con lógica `AND` / `OR` sobre:

- `organizationId`, `workspaceId`, `subtreeRootPageId`
- `title`, `content`, `status`, `isFavorite`, `hasPendingSync`
- `tags` (`contains`, `not_contains`, `in`)
- `property:<propertyId>` (texto, número, fecha, booleano, select, multi-select)
- `createdAt` / `updatedAt` (`before`, `after`, `between`)
