# Trazena — Arquitectura de Información, Sitemap y Flujos

## 1. Clasificación por alcance

```mermaid
flowchart TD
  G["Global (/ · Ctrl+K · Ctrl+Shift+P)"] --> N1["Inicio (/)"]
  G --> N2["Explorar (/explore)"]
  G --> N3["Diario (/daily)"]
  G --> N4["Recordatorios (/reminders)"]

  O["Organización (/o/:org)"] --> W["Espacio (/o/:org/:ws)"]
  W --> P["Página (/o/:org/:ws/:slug)"]
  P --> SP["Subpáginas recursivas"]
  P --> PC["Contextual: Lectura / Edición · Propiedades · TOC · Historial · Exportar"]

  T["Herramientas"] --> T1["Plantillas (/templates)"]
  T --> T2["Importar (/import)"]
  T --> T3["Salud del conocimiento (/health)"]

  S["Sistema"] --> S1["Sincronización (/settings/sync)"]
  S --> S2["Almacenamiento (/settings/storage)"]
  S --> S3["Configuración y Atajos (/settings · /settings/shortcuts · /settings/updates)"]
  S --> S4["Recuperación (/recovery)"]
```

### Reglas de navegación lateral
1. **Navegación primaria** (`Inicio`, `Explorar`, `Diario`, `Recordatorios`): tareas diarias y de consulta global.
2. **Ámbito de organización activa**: selector de organización + `Favoritos` + `Espacios` y árbol recursivo de páginas.
3. **Herramientas** (`Plantillas`, `Importar`, `Salud`): capacidades complementarias de captura y mantenimiento, separadas visualmente de la navegación principal.
4. **Sistema** (`Sincronización`, `Almacenamiento`, `Configuración`): administración y estado técnico en el pie del sidebar.

---

## 2. Flujos principales (User Flows)

### 2.1. Captura rápida y transición Lectura ↔ Edición
```mermaid
flowchart LR
  Start["Inicio o Sidebar"] -->|"+ Nueva página"| Create["Crear página en espacio activo"]
  Create --> OpenEmpty["Abrir página vacía"]
  OpenEmpty --> EditMode["Modo Edición automático"]
  EditMode --> LocalSave["Guardado local automático (IndexedDB)"]
  LocalSave -->|"Botón Lectura / Cambio de página"| Flush["flushSave() sin pérdida de cambios"]
  Flush --> ReadMode["Modo Lectura (toolbar oculta)"]
  ReadMode -->|"Botón Editar / Tecla E / Doble clic"| EditMode
```

### 2.2. Ciclo Local-First y Sincronización Manual
```mermaid
flowchart LR
  Edit["Edición en documento"] --> IDB["Guardado local inmediato (IndexedDB)"]
  IDB --> Pending["Estado: N cambio(s) pendientes de sincronizar"]
  Pending -->|"Sin conexión"| Offline["Trabajo continuo offline (sin pérdida)"]
  Pending -->|"Clic en Sincronizar (manual)"| CheckAuth{"¿Sesión remota activa?"}
  CheckAuth -->|"Sí"| Sync["Push/Pull incremental con Cloudflare D1"]
  CheckAuth -->|"Expirada"| Reauth["Aviso claro para reiniciar sesión sin borrar datos"]
  Sync -->|"Sin conflictos"| Done["Estado: Sincronizado"]
  Sync -->|"Conflicto detectado"| Conflict["Centro de Sincronización (/settings/sync) para resolución"]
```

### 2.3. Descubrimiento y consulta (Búsqueda vs Explorar vs Árbol)
- **Filtrar árbol (sidebar):** localizar rápidamente una página por título dentro de la bóveda.
- **Búsqueda rápida (`Ctrl+K`):** salto inmediato a cualquier documento por título o contenido.
- **Explorar (`/explore`):** filtrado avanzado por etiquetas, propiedades personalizadas, vistas guardadas y revisión estructurada.
- **Recientes / Favoritos:** retomar trabajo activo sin navegar jerarquías.
