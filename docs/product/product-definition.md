# Trazena — Definición de Producto, Capacidades y Glosario

## 1. Definición del producto

**Trazena** es un workspace personal y técnico de gestión del conocimiento **local-first**, construido sobre una jerarquía clara (`Organización → Espacio → Página → Subpáginas recursivas`) y documentos portables en Markdown.

### Propósito y propuesta de valor
- **Qué problema resuelve:** la fragmentación del conocimiento personal y técnico entre notas efímeras, herramientas dependientes de conexión y editores que secuestran el formato o degradan el rendimiento.
- **Para quién existe:** profesionales técnicos, desarrolladores, investigadores y usuarios avanzados que necesitan capturar, estructurar, consultar y preservar documentación propia con velocidad instantánea, privacidad y disponibilidad total sin conexión.
- **Qué NO pretende ser:** una suite colaborativa multi-usuario en tiempo real, un gestor de tareas/Kanban corporativo ni un clon genérico de dashboards con métricas decorativas.
- **Principios diferenciadores:**
  1. **Local-first real:** IndexedDB es la fuente inmediata de verdad; la nube (Cloudflare Workers + D1) actúa como respaldo y sincronización manual explícita bajo control del usuario.
  2. **Contenido como protagonista:** cada control visible debe justificar el espacio que ocupa según la tarea actual (leer, escribir, organizar o administrar).
  3. **Portabilidad sin lock-in:** Markdown estándar extendido (tablas GFM, código, Mermaid, KaTeX, callouts) y exportación multiformato.
  4. **Costo operativo USD 0:** 100 % operable dentro de capas gratuitas (GitHub Pages + Cloudflare Workers Free + D1 Free).

---

## 2. Jobs To Be Done (JTBD)

| Ciclo | Job To Be Done | Módulos que responden |
|---|---|---|
| **Capturar** | Registrar una idea, nota diaria o guía técnica en menos de 2 clics, incluso sin conexión. | Inicio (`+ Nueva página`, `Nota de hoy`), Diario (`/daily`), Importador (`/import`), Plantillas (`/templates`). |
| **Organizar** | Estructurar proyectos y áreas sin límites artificiales de profundidad ni rutas opacas. | Organizaciones (`/o/:org`), Espacios (`/o/:org/:ws`), Árbol recursivo, Mover/Duplicar, Etiquetas y Propiedades. |
| **Conectar** | Relacionar documentos y detectar conocimiento aislado o desactualizado. | Enlaces internos (`[[Página]]`), Backlinks, Tabla de contenidos, Explorador (`/explore`), Salud (`/health`). |
| **Consultar** | Leer documentación larga, tablas y diagramas sin ruido visual ni controles de edición. | Modo Lectura, Búsqueda rápida (`Ctrl+K`), Paleta de comandos (`Ctrl+Shift+P`), Vista dividida, Favoritos/Recientes. |
| **Editar** | Redactar en editor visual (Tiptap) o Markdown puro con continuidad de foco y guardado local inmediato. | Modo Edición, Toolbar adaptativa (escritorio/móvil), Comandos `/`, Buscar/Reemplazar, Extraer/Fusionar. |
| **Mantener & Preservar** | Revisar vigencia, recuperar versiones anteriores, exportar y sincronizar manualmente entre dispositivos. | Recordatorios (`/reminders`), Historial de versiones, Exportación, Sincronización (`/settings/sync`), Almacenamiento (`/settings/storage`), Recuperación (`/recovery`). |

---

## 3. Matriz de capacidades (estado real verificado)

| Capacidad | Alcance | Punto de entrada | Estado | Observaciones / Oportunidades |
|---|---|---|---|---|
| Inicio / Dashboard | Global | `/` | Implementada | Evolucionada a grid asimétrico 2 columnas, captura rápida `+ Nueva página` y rutas legibles. |
| Organizaciones y Espacios | Organización / Espacio | Selector lateral, `/o/:org`, `/o/:org/:ws` | Implementada | Ancho fluido; breadcrumbs y acciones contextualizadas. |
| Páginas y subpáginas recursivas | Página | Árbol lateral, `/o/:org/:ws/...` | Implementada | Lectura vs Edición diferenciadas; supresión no destructiva de `<h1>` duplicado en lectura. |
| Editor visual + Markdown | Página (Edición) | Botón `Editar` / tecla `E` / doble clic | Implementada | Toolbar de 1 fila en escritorio y barra compacta + drawer + `visualViewport` en móvil. |
| Propiedades, Etiquetas, TOC y Backlinks | Página (Contextual) | Toggle `Propiedades e índice` | Implementada | Rail lateral sticky (`>= 1200px`) cerrado por defecto para no empujar el documento. |
| Explorador y Vistas guardadas | Global | `/explore` | Implementada | Clarificado como herramienta de consulta/filtrado avanzado frente a búsqueda rápida (`Ctrl+K`). |
| Notas diarias | Global | `/daily`, acción en Inicio | Implementada | Integrada como acceso rápido en navegación primaria e Inicio. |
| Recordatorios | Global / Página | `/reminders`, Inicio | Implementada | Priorizados en columna de atención del Inicio cuando hay vencidos/próximos. |
| Plantillas e Importación | Herramientas | `/templates`, `/import` | Implementada | Separadas en grupo "Herramientas" del sidebar para reducir ruido en navegación primaria. |
| Salud del conocimiento | Herramientas | `/health`, Inicio | Implementada | Mantiene revisión de vigencia y páginas huérfanas; separada de navegación primaria. |
| Sincronización manual + Conflictos | Sistema | Botón `Sincronizar`, `/settings/sync` | Implementada | Lenguaje claro orientado a tarea (sin exponer jerga "Outbox" en UI principal). |
| Historial y Exportación | Página / Espacio | Menú `···` del documento | Implementada | Accesibles sin saturar la cabecera del documento. |
| Almacenamiento, Atajos y Diagnóstico | Sistema | Footer sidebar, `/settings/*`, `/recovery` | Implementada | Agrupados en sección de sistema. |

---

## 4. Glosario de producto (Content Design)

| Término oficial UI | Evitar en UI principal | Significado para el usuario |
|---|---|---|
| **Inicio** | Dashboard | Punto de partida para retomar trabajo, capturar y atender pendientes. |
| **Organización** | Tenant / Root | Contexto de mayor nivel (ej. *Personal*, *Trabajo*, *Trazena*). |
| **Espacio** | Workspace (en español) | Área temática dentro de una organización que contiene páginas. |
| **Página / Subpágina** | Nodo / Doc | Documento Markdown jerárquico; puede contener subpáginas anidadas. |
| **Guardado local** | Persisted in IDB | Cambios guardados en este dispositivo (seguros sin conexión). |
| **Pendiente de sincronizar** | Cambios en Outbox | Cambios guardados localmente que aún no se han enviado a la nube. |
| **Sincronizado** | Synced | El contenido local coincide con la última sincronización remota. |
| **Sin conexión** | Offline mode | Sin acceso a Internet; la lectura, creación y edición local siguen operativas. |
| **Lectura / Edición** | Vista previa | Dos modos claros: consultar sin distracciones vs modificar el documento. |
| **Salud del conocimiento** | Health | Revisión de vigencia, páginas sin enlaces y mantenimiento de la bóveda. |
