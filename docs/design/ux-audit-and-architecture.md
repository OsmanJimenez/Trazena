# Trazena — Auditoría UX/UI, Arquitectura del Workspace y Decisiones de Diseño

## 1. Hallazgos de auditoría heurística (evidencia real)

| ID | Severidad | Pantalla / Área | Hallazgo comprobado | Solución aplicada |
|---|---|---|---|---|
| **UX-01** | **P0** | Editor móvil (`390×844`) | La cinta de formato ocupaba `303 px` y el panel de propiedades `292 px`; el contenido empezaba en `top: 1005 px` (0 % visible). | Modo lectura sin toolbar (`0 px`), toolbar móvil de 1 fila (`43 px`) + drawer expandible + `visualViewport`, propiedades cerradas por defecto. |
| **UX-02** | **P1** | Página (Lectura/Edición) | Título duplicado visible: `<h1>` de página + `# Título` inicial dentro del Markdown. | Supresión visual no destructiva del primer `<h1>` en modo lectura cuando coincide exactamente con el título de la página (sin alterar el Markdown del usuario). |
| **UX-03** | **P1** | Inicio (`/`) | Layout en una sola columna estrecha, rutas técnicas (`/o/trazena/...`) en Recientes, sin CTA global `+ Nueva página`, y acciones de baja frecuencia (`Personalizar inicio`) compitiendo con tareas principales. | Grid adaptativo 2 columnas (Trabajo y Continuidad / Atención y Estado), CTA primario `+ Nueva página`, contexto humano (`Org › Espacio`) en lugar de slugs técnicos. |
| **UX-04** | **P1** | Sidebar | 6 botones en caja de igual peso mezclando navegación primaria (`Explorar`, `Diario`), productividad (`Recordatorios`), herramientas (`Plantillas`, `Importar`) y mantenimiento (`Salud`). | Separación explícita en 4 niveles: Navegación primaria, Ámbito de organización (árbol), Herramientas (secundario) y Sistema (pie). |
| **UX-05** | **P1** | Editor escritorio | Contenedor rígido de `820 px`, header de documento de `108 px` (12 botones planos) y barra de edición de 2 filas (`64 px`). | Workspace fluido con medida de lectura (`74ch`) + bloques técnicos anchos + toggle `Ancho completo`, header en 1 fila (`39 px`) con menú `···`, toolbar en 1 fila (`42 px`) y rail inspector sticky (`290 px`). |
| **UX-06** | **P2** | Estados Local-First | Etiquetas técnicas como `"Local-First"` y `"Outbox"` no comunicaban claramente si había cambios sin sincronizar o solo guardados localmente. | Indicadores semánticos orientados a tarea: `"En línea"`, `"Sin conexión"`, `"N pendientes"`, `"Guardado local"` y `"Sincronizado"`. |
| **UX-07** | **P2** | Edición | Ruta técnica `/o/...` y leyenda persistente de sintaxis ocupaban espacio constante en el lienzo. | Ruta accesible desde menú `···` (Editar ruta) y leyenda compactada/discreta en el pie del editor. |

---

## 2. Arquitectura del Workspace por tipo de tarea

| Tipo de Workspace | Pantallas | Composición | Prioridad espacial |
|---|---|---|---|
| **Dashboard / Inicio** | `/` | Grid 2 columnas (`1.55fr / 0.9fr` en `>= 1024px`, 1 columna en móvil/tablet) | Captura rápida, retomar recientes/favoritos, atención a vencidos y estado local-first. |
| **Lectura** | `/o/:org/:ws/:slug` (lectura) | Workspace fluido + prosa `74ch` + bloques amplios + rail inspector opcional (`290px`) | 0 px de toolbar; contenido inicia en `~144–169 px`. |
| **Edición** | `/o/:org/:ws/:slug` (edición) | Workspace fluido + toolbar sticky 1 fila (`42px`) + lienzo Tiptap/Markdown | Foco sostenido, preservación de scroll y guardado local inmediato. |
| **Organización / Espacio** | `/o/:org`, `/o/:org/:ws` | Contenedor fluido (`min(100%, 1160px)`) con grids auto-fill | Orientación jerárquica y creación directa. |
| **Exploración y Sistema** | `/explore`, `/settings/*` | Contenedores fluidos con tablas/listas escaneables | Claridad de filtros, estados y acciones de mantenimiento. |

---

## 3. Decisiones de diseño y reutilización de Atralume

- **Atralume como base oficial:** todos los botones (`atrButton`), botones de icono (`atrIconButton`), tarjetas (`atr-card`), diálogos (`AtralumeDialog`), notificaciones (`AtralumeSnackbar`), estados vacíos (`atr-empty-state`) e iconos (`atr-icon`) reutilizan `@osmanjimenez/atralume` y sus tokens semánticos claro/oscuro.
- **Composición específica de Trazena:** la toolbar adaptativa ([page-editor-toolbar.component.ts](file:///c:/Users/osman/OneDrive/Documentos/Projectos/Trazena/apps/web/src/app/features/page/page-editor-toolbar.component.ts)) y el shell jerárquico viven en `apps/web` sin contaminar Atralume con lógica de dominio.
- **Sin cambios destructivos:** los datos en IndexedDB, el esquema D1, la autenticación con Identra y la política de sincronización manual se mantienen 100 % intactos.
