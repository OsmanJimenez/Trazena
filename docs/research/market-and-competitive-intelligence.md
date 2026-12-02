# Trazena — Investigación de Mercado, Inteligencia Competitiva y Simplificación

> **Fecha de verificación:** 2026-12-02 · **Alcance:** Investigación estratégica (sin modificaciones al código de producción).
> **Contexto base:** Ver definición formal del producto en [docs/product/product-definition.md](../product/product-definition.md).

---

## 1. Perfil real del usuario y propósito (Product Context)

Trazena tiene **un único usuario real**: su propietario, ingeniero de sistemas y desarrollador de software. Su necesidad central es mantener durante años una **biblioteca textual personal local-first** de *papers* técnicos y personales (especificaciones, guías, ADRs, código, apuntes, análisis) accesible desde escritorio y móvil, con costo operativo **USD 0**, sin almacenamiento de binarios/multimedia y sin dependencias SaaS pagas.

---

## 2. Investigación de mercado e inteligencia competitiva

### 2.1. Productos comerciales y freemium estudiados

| Producto | Fortaleza principal valorada por usuarios técnicos | Patrón transferible a Trazena | Motivo de no replicar completo |
|---|---|---|---|
| **Bear / UpNote** | Arranque instantáneo, escritura Markdown sin fricción, cero configuración previa, interfaz sobria que no exige diseñar bases de datos. | Captura inmediata, lectura/edición limpia, simplicidad sin formularios obligatorios. | Propietarios, suscripción para sync multi-dispositivo. |
| **Craft / iA Writer / Typora** | Excelencia tipográfica, foco en lectura y escritura larga, vista limpia sin ruido de controles. | Distinción clara lectura vs edición, medida de lectura cómoda (`74ch`) + bloques técnicos anchos. | Enfoque editorial/pago o exclusivamente desktop. |
| **DEVONthink** | Recuperación potente sobre miles de documentos personales sin mantenimiento manual obsesivo. | Priorizar recuperación instantánea sobre clasificación manual exhaustiva. | Solo ecosistema Apple, orientado también a PDF/binarios. |
| **Notion** | Jerarquía recursiva intuitiva (`Página → Subpáginas`), comandos `/`, bloques estructurados. | Modelo de páginas anidadas y comandos `/` ligeros (ya en Trazena). | Pesado en móvil, cloud-first, bloat corporativo y bases de datos genéricas. |
| **Readwise Reader** | Excelente experiencia de lectura y navegación de documentos largos (TOC, atajos de teclado). | Navegación rápida por encabezados y lectura cómoda. | Producto de suscripción orientado a ingesta web/PDF. |
| **Evernote / OneNote / Tana / Capacities / Heptabase / Milanote** | Almacenamiento multimedia, lienzos visuales o grafos/objetos tipados. | Ninguno crítico para Trazena (descartados por alcance). | Alta complejidad, costo o enfoque ajeno a una biblioteca textual personal. |

### 2.2. Productos open source y especializados

| Producto | Fortaleza relevante | Patrón transferible | Riesgos / límites observados |
|---|---|---|---|
| **Obsidian** *(free local, sync pago)* | Velocidad local, Markdown portable, búsqueda rápida, backlinks y atajos de teclado. | Enlaces internos, backlinks y comandos por teclado (ya presentes en Trazena). | Fatiga de plugins, sync pago/complejo, grafos decorativos que no resuelven recuperación. |
| **SiYuan / TriliumNext / Joplin** | Local-first real, árbol jerárquico profundo, búsqueda offline y exportación abierta. | Búsqueda local indexada, preservación a largo plazo y exportación Markdown/HTML. | Curva de complejidad en SiYuan/Trilium; UI menos refinada en Joplin. |
| **BookStack / Wiki.js** | Estructura documental clara (`Estantería → Libro → Página`) y lectura limpia. | Claridad jerárquica `Organización → Espacio → Página`. | Orientados a servidor/equipos, no local-first en navegador. |

### 2.3. Referencias transversales (herramientas de desarrollador)

| Sistema | Patrón de alto valor para Trazena |
|---|---|
| **Visual Studio Code** | Búsqueda global instantánea (`Ctrl+Shift+F` / `Ctrl+P`) con tokenización amigable a `camelCase` / `snake_case` / rutas, fragmentos de código resaltados y salto directo a línea/sección. |
| **DevDocs / MDN / Angular Docs** | Búsqueda offline instantánea por prefijo y navegación de teclado sin latencia de red. |
| **Raycast / Alfred** | Paleta de comandos unificada de baja latencia con separación clara entre buscar documentos y ejecutar acciones. |

---

## 3. Investigación inversa: por qué los desarrolladores abandonan PKMs complejos

La evidencia recurrente en comunidades técnicas (2024–2026) muestra un patrón consistente de abandono hacia herramientas minimalistas:

1. **Trampa de "configuración sobre creación" (Meta-Work):** invertir más tiempo manteniendo propiedades, plantillas complejas, plugins y taxonomías que escribiendo o consultando conocimiento.
2. **Fatiga de grafos y backlinks:** las visualizaciones de grafo con miles de nodos se vuelven ruido visual; en la práctica diaria el usuario técnico necesita **recuperación rápida por búsqueda**, no navegar un grafo.
3. **Impuesto de sincronización multi-dispositivo:** cuando la sincronización falla o exige fricción constante (ej. re-autenticaciones frecuentes), se rompe el hábito de uso.
4. **Sobrecarga de producto (navaja suiza):** intentar absorber tareas, calendarios, CRM y bases de datos degrada la velocidad y la claridad del núcleo documental.

---

## 4. Reporte de simplificación de producto (auditoría de capacidades actuales de Trazena)

Evaluación crítica (rol *Product Simplification Reviewer*) sobre las capacidades **ya implementadas** en Trazena:

| Capacidad actual | Diagnóstico de utilidad real | Recomendación |
|---|---|---|
| **Jerarquía Org → Espacio → Página**, **Editor visual/MD**, **Búsqueda (`Ctrl+K`)**, **Sync manual**, **Historial**, **Exportación**, **Favoritos/Recientes** | Núcleo de alto valor recurrente. | **Consolidar y perfeccionar** (especialmente buscador técnico). |
| **Propiedades personalizadas** (`PageKnowledgePanel`) | Útiles solo si son opcionales y nunca obligatorias. Riesgo de sobre-clasificación si se añaden propiedades fijas (autor, idioma, prioridad). | **Mantener ocultas por defecto** en rail contextual; **NO agregar** propiedades predefinidas. |
| **Salud del conocimiento (`/health`)**, **Plantillas (`/templates`)**, **Importar (`/import`)** | Uso esporádico/herramental, no diario. | **Mantener en grupo secundario "Herramientas"** del sidebar (ya ajustado); no expandir alcance. |
| **Recordatorios (`/reminders`)** y **Notas diarias (`/daily`)** | Útiles solo como apoyo ligero al conocimiento; riesgo de derivar en gestor de tareas/calendario general. | **Mantener estables sin ampliar** hacia calendario general, recurrencias complejas ni Kanban. |
| **Vistas guardadas (`/explore`)** | Útil con bibliotecas grandes (`> 500` docs), pero redundante si duplica filtros básicos. | **Mantener como capacidad secundaria** dentro de `/explore`; no darle entrada propia en sidebar. |

---

## 5. Fuentes consultadas (verificadas 2026-12-02)

- Cloudflare D1 Official Limits & Pricing: `https://developers.cloudflare.com/d1/platform/limits/` (verificado vía búsqueda web 2026-12-02: 5M reads/día, 100k writes/día, 5 GB total, 500 MB/DB en plan Free).
- Cloudflare Workers Free Plan Limits: `https://developers.cloudflare.com/workers/platform/limits/` (verificado 2026-12-02: 100k req/día, 10 ms CPU/invocación, 128 MB RAM).
- MiniSearch (`lucaong/minisearch`, MIT): `https://github.com/lucaong/minisearch` — instalado en Trazena `v7.2.0`.
- FlexSearch (`nextapps-de/flexsearch`, Apache-2.0): `https://github.com/nextapps-de/flexsearch`.
- Orama (`oramasearch/orama`, Apache-2.0): `https://github.com/oramasearch/orama`.
- uFuzzy (`leeoniya/uFuzzy`, MIT): `https://github.com/leeoniya/uFuzzy`.
- Análisis cualitativo de migración desde PKMs complejos hacia herramientas Markdown minimalistas (Bear, UpNote, DEVONthink, VS Code + Markdown): fuentes comunitarias técnicas (DEV.to, Medium, Reddit, GitNotes; evidencia cualitativa, no cuantitativa).
