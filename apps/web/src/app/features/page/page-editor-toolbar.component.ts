import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  input,
  output,
  signal,
} from '@angular/core';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import type { SaveStatus } from '../../core/state/knowledge.store';

export type EditSubMode = 'visual' | 'source';

export type FormatCommand =
  | 'toggleBold'
  | 'toggleItalic'
  | 'toggleUnderline'
  | 'toggleStrike'
  | 'toggleHighlight'
  | 'toggleCode'
  | 'toggleBulletList'
  | 'toggleOrderedList'
  | 'toggleTaskList'
  | 'toggleBlockquote'
  | 'toggleCodeBlock';

export type TableCommand = 'addRowAfter' | 'deleteRow' | 'addColumnAfter' | 'deleteColumn';
export type SourceSnippetKind = 'mermaid' | 'math' | 'callout' | 'table';

@Component({
  selector: 'trz-page-editor-toolbar',
  standalone: true,
  imports: [AtralumeIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="toolbar-shell"
      [class.is-kb-docked]="keyboardInset() > 0"
      [style.--trz-kb-inset.px]="keyboardInset()"
      role="toolbar"
      aria-label="Herramientas de formato y edición"
    >
      <div class="toolbar-primary">
        <!-- Edit sub-mode: Visual vs Markdown source -->
        <div class="submode-switch" role="group" aria-label="Tipo de editor">
          <button
            type="button"
            class="submode-btn"
            [class.active]="subMode() === 'visual'"
            (click)="subModeChange.emit('visual')"
          >
            Visual
          </button>
          <button
            type="button"
            class="submode-btn"
            [class.active]="subMode() === 'source'"
            (click)="subModeChange.emit('source')"
          >
            MD
          </button>
        </div>

        <span class="tb-sep" aria-hidden="true"></span>

        <!-- Scrollable single-row primary controls -->
        <div class="controls-strip">
          @if (subMode() === 'visual') {
            <button
              type="button"
              class="tb-btn icon-only"
              title="Deshacer (Ctrl+Z)"
              aria-label="Deshacer"
              (click)="undo.emit()"
            >
              <atr-icon name="undo" size="small" />
            </button>
            <button
              type="button"
              class="tb-btn icon-only"
              title="Rehacer (Ctrl+Y)"
              aria-label="Rehacer"
              (click)="redo.emit()"
            >
              <atr-icon name="redo" size="small" />
            </button>

            <span class="tb-sep" aria-hidden="true"></span>

            <button
              type="button"
              class="tb-btn"
              [class.active]="activeStates().h1"
              title="Título 1 (# )"
              (click)="heading.emit(1)"
            >
              H1
            </button>
            <button
              type="button"
              class="tb-btn"
              [class.active]="activeStates().h2"
              title="Título 2 (## )"
              (click)="heading.emit(2)"
            >
              H2
            </button>
            <button
              type="button"
              class="tb-btn hide-compact"
              [class.active]="activeStates().h3"
              title="Título 3 (### )"
              (click)="heading.emit(3)"
            >
              H3
            </button>

            <span class="tb-sep" aria-hidden="true"></span>

            <button
              type="button"
              class="tb-btn"
              [class.active]="activeStates().bold"
              title="Negrita (Ctrl+B)"
              aria-label="Negrita"
              (click)="format.emit('toggleBold')"
            >
              <strong>B</strong>
            </button>
            <button
              type="button"
              class="tb-btn"
              [class.active]="activeStates().italic"
              title="Cursiva (Ctrl+I)"
              aria-label="Cursiva"
              (click)="format.emit('toggleItalic')"
            >
              <em>I</em>
            </button>
            <button
              type="button"
              class="tb-btn hide-compact"
              [class.active]="activeStates().underline"
              title="Subrayado (Ctrl+U)"
              aria-label="Subrayado"
              (click)="format.emit('toggleUnderline')"
            >
              <u>U</u>
            </button>
            <button
              type="button"
              class="tb-btn hide-compact"
              [class.active]="activeStates().strike"
              title="Tachado"
              aria-label="Tachado"
              (click)="format.emit('toggleStrike')"
            >
              <s>S</s>
            </button>
            <button
              type="button"
              class="tb-btn hide-compact"
              [class.active]="activeStates().code"
              title="Código en línea"
              aria-label="Código en línea"
              (click)="format.emit('toggleCode')"
            >
              <code>&lt;/&gt;</code>
            </button>
            <button
              type="button"
              class="tb-btn hide-compact"
              [class.active]="activeStates().highlight"
              title="Resaltar texto"
              (click)="format.emit('toggleHighlight')"
            >
              Resaltar
            </button>

            <span class="tb-sep" aria-hidden="true"></span>

            <button
              type="button"
              class="tb-btn"
              [class.active]="activeStates().bulletList"
              title="Lista con viñetas"
              aria-label="Lista con viñetas"
              (click)="format.emit('toggleBulletList')"
            >
              •
            </button>
            <button
              type="button"
              class="tb-btn hide-compact"
              [class.active]="activeStates().orderedList"
              title="Lista numerada"
              aria-label="Lista numerada"
              (click)="format.emit('toggleOrderedList')"
            >
              1.
            </button>
            <button
              type="button"
              class="tb-btn"
              [class.active]="activeStates().taskList"
              title="Lista de tareas"
              aria-label="Lista de tareas"
              (click)="format.emit('toggleTaskList')"
            >
              ☑
            </button>
            <button
              type="button"
              class="tb-btn icon-only"
              title="Insertar enlace"
              aria-label="Insertar enlace"
              (click)="link.emit()"
            >
              <atr-icon name="link" size="small" />
            </button>
            <button
              type="button"
              class="tb-btn hide-compact"
              [class.active]="activeStates().codeBlock"
              title="Bloque de código"
              (click)="format.emit('toggleCodeBlock')"
            >
              Código
            </button>
            <button
              type="button"
              class="tb-btn hide-compact"
              title="Insertar tabla 3×3"
              (click)="insertTable.emit()"
            >
              Tabla
            </button>
            <button
              type="button"
              class="tb-btn"
              [class.active]="slashOpen()"
              title="Insertar bloque (/)"
              (click)="toggleSlash.emit()"
            >
              / Bloque
            </button>

            @if (activeStates().table) {
              <span class="tb-sep" aria-hidden="true"></span>
              <button type="button" class="tb-btn accent" title="Agregar fila" (click)="tableOp.emit('addRowAfter')">+Fila</button>
              <button type="button" class="tb-btn" title="Eliminar fila" (click)="tableOp.emit('deleteRow')">-Fila</button>
              <button type="button" class="tb-btn accent" title="Agregar columna" (click)="tableOp.emit('addColumnAfter')">+Col</button>
              <button type="button" class="tb-btn" title="Eliminar columna" (click)="tableOp.emit('deleteColumn')">-Col</button>
            }
          } @else {
            <button type="button" class="tb-btn" (click)="sourceSnippet.emit('table')">+ Tabla</button>
            <button type="button" class="tb-btn" (click)="sourceSnippet.emit('callout')">+ Callout</button>
            <button type="button" class="tb-btn" (click)="sourceSnippet.emit('mermaid')">+ Mermaid</button>
            <button type="button" class="tb-btn" (click)="sourceSnippet.emit('math')">+ KaTeX</button>
          }
        </div>

        <!-- Right cluster: Mobile expand / Desktop overflow + Save indicator -->
        <div class="toolbar-end">
          <button
            type="button"
            class="tb-btn icon-only mobile-only"
            [class.active]="drawerOpen()"
            [attr.aria-expanded]="drawerOpen()"
            title="Más herramientas de formato"
            aria-label="Más herramientas de formato"
            (click)="drawerOpen.update((v) => !v)"
          >
            <atr-icon [name]="drawerOpen() ? 'chevron-up' : 'sliders'" size="small" />
          </button>

          <div class="overflow-wrap desktop-only">
            <button
              type="button"
              class="tb-btn icon-only"
              [class.active]="overflowOpen()"
              [attr.aria-expanded]="overflowOpen()"
              aria-haspopup="menu"
              title="Más herramientas"
              aria-label="Más herramientas"
              (click)="overflowOpen.update((v) => !v); $event.stopPropagation()"
            >
              <atr-icon name="more-horizontal" size="small" />
            </button>

            @if (overflowOpen()) {
              <div class="overflow-menu" role="menu" (click)="$event.stopPropagation()">
                @if (subMode() === 'visual') {
                  <button
                    type="button"
                    class="menu-item"
                    role="menuitem"
                    [class.active]="activeStates().blockquote"
                    (click)="format.emit('toggleBlockquote'); overflowOpen.set(false)"
                  >
                    <span>Cita</span>
                    <kbd>&gt;</kbd>
                  </button>
                  <button
                    type="button"
                    class="menu-item"
                    role="menuitem"
                    (click)="internalLink.emit(); overflowOpen.set(false)"
                  >
                    <span>Enlace interno [[Página]]</span>
                  </button>
                  <div class="menu-divider"></div>
                }
                <button
                  type="button"
                  class="menu-item"
                  role="menuitem"
                  [class.active]="findOpen()"
                  (click)="toggleFind.emit(); overflowOpen.set(false)"
                >
                  <span>Buscar y reemplazar</span>
                  <kbd>Ctrl+H</kbd>
                </button>
                <button
                  type="button"
                  class="menu-item"
                  role="menuitem"
                  (click)="extractSelection.emit(); overflowOpen.set(false)"
                >
                  <span>Extraer selección a subpágina</span>
                </button>
                <button
                  type="button"
                  class="menu-item"
                  role="menuitem"
                  (click)="mergePage.emit(); overflowOpen.set(false)"
                >
                  <span>Fusionar con otra página</span>
                </button>
              </div>
            }
          </div>

          <span
            class="save-indicator"
            [attr.data-status]="saveStatus()"
            [title]="statusLabel()"
            role="status"
            aria-live="polite"
          >
            <span class="status-dot"></span>
            <span class="status-text">{{ statusLabel() }}</span>
          </span>
        </div>
      </div>

      <!-- Expandable compact mobile drawer (only visible on mobile when tapped) -->
      @if (drawerOpen()) {
        <div class="mobile-drawer" role="group" aria-label="Herramientas adicionales">
          @if (subMode() === 'visual') {
            <button type="button" class="tb-btn" [class.active]="activeStates().h3" (click)="heading.emit(3)">H3</button>
            <button type="button" class="tb-btn" [class.active]="activeStates().underline" (click)="format.emit('toggleUnderline')"><u>U</u></button>
            <button type="button" class="tb-btn" [class.active]="activeStates().strike" (click)="format.emit('toggleStrike')"><s>S</s></button>
            <button type="button" class="tb-btn" [class.active]="activeStates().highlight" (click)="format.emit('toggleHighlight')">Resaltar</button>
            <button type="button" class="tb-btn" [class.active]="activeStates().code" (click)="format.emit('toggleCode')"><code>&lt;/&gt;</code></button>
            <button type="button" class="tb-btn" [class.active]="activeStates().orderedList" (click)="format.emit('toggleOrderedList')">1. Lista</button>
            <button type="button" class="tb-btn" [class.active]="activeStates().blockquote" (click)="format.emit('toggleBlockquote')">Cita</button>
            <button type="button" class="tb-btn" [class.active]="activeStates().codeBlock" (click)="format.emit('toggleCodeBlock')">Código</button>
            <button type="button" class="tb-btn" (click)="insertTable.emit(); drawerOpen.set(false)">Tabla</button>
            <button type="button" class="tb-btn" (click)="internalLink.emit(); drawerOpen.set(false)">[[Página]]</button>
          }
          <button type="button" class="tb-btn" [class.active]="findOpen()" (click)="toggleFind.emit(); drawerOpen.set(false)">Buscar</button>
          <button type="button" class="tb-btn" (click)="extractSelection.emit(); drawerOpen.set(false)">Extraer</button>
          <button type="button" class="tb-btn" (click)="mergePage.emit(); drawerOpen.set(false)">Fusionar</button>
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      position: sticky;
      top: 0;
      z-index: 12;
    }

    .toolbar-shell {
      display: flex;
      flex-direction: column;
      border: 1px solid var(--trz-border);
      border-radius: var(--trz-radius-sm);
      background: color-mix(in srgb, var(--trz-bg-elevated) 92%, transparent);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      box-shadow: var(--trz-shadow-sm);
    }

    .toolbar-primary {
      display: flex;
      align-items: center;
      gap: 0.3rem;
      padding: 0.28rem 0.45rem;
      min-height: 40px;
    }

    .submode-switch {
      display: inline-flex;
      padding: 2px;
      border: 1px solid var(--trz-border-strong);
      border-radius: var(--trz-radius-sm);
      background: var(--trz-bg-subtle);
      flex-shrink: 0;
    }

    .submode-btn {
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--trz-text-muted);
      font: inherit;
      font-size: 0.72rem;
      font-weight: 500;
      padding: 0.2rem 0.48rem;
      border-radius: 4px;
      cursor: pointer;
      transition: background 120ms ease, color 120ms ease;

      &.active {
        background: var(--trz-text);
        color: var(--trz-bg);
        font-weight: 600;
      }
    }

    .controls-strip {
      display: flex;
      align-items: center;
      gap: 0.12rem;
      flex: 1;
      min-width: 0;
      overflow-x: auto;
      scrollbar-width: none;
      -webkit-overflow-scrolling: touch;

      &::-webkit-scrollbar {
        display: none;
      }
    }

    .tb-btn {
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--trz-text-muted);
      font: inherit;
      font-size: 0.77rem;
      line-height: 1;
      min-height: 28px;
      padding: 0.24rem 0.46rem;
      border-radius: 5px;
      cursor: pointer;
      white-space: nowrap;
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.2rem;
      transition: background 120ms ease, color 120ms ease;

      &:hover {
        background: var(--trz-bg-hover);
        color: var(--trz-text);
      }

      &.active {
        background: var(--trz-accent-soft);
        color: var(--trz-accent);
        font-weight: 600;
      }

      &.accent {
        color: var(--trz-accent);
        font-weight: 600;
      }

      &.icon-only {
        width: 28px;
        padding: 0;
      }
    }

    .tb-sep {
      width: 1px;
      height: 16px;
      background: var(--trz-border);
      margin: 0 0.14rem;
      flex-shrink: 0;
    }

    .toolbar-end {
      display: flex;
      align-items: center;
      gap: 0.25rem;
      flex-shrink: 0;
    }

    .overflow-wrap {
      position: relative;
    }

    .overflow-menu {
      position: absolute;
      top: calc(100% + 6px);
      right: 0;
      min-width: 220px;
      padding: 0.3rem;
      border: 1px solid var(--trz-border-strong);
      border-radius: var(--trz-radius-md);
      background: var(--trz-bg-elevated);
      box-shadow: var(--trz-shadow-md);
      display: flex;
      flex-direction: column;
      gap: 0.1rem;
      z-index: 30;
    }

    .menu-item {
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--trz-text);
      font: inherit;
      font-size: 0.81rem;
      padding: 0.42rem 0.6rem;
      border-radius: var(--trz-radius-sm);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      cursor: pointer;
      text-align: left;

      kbd {
        font-family: var(--trz-font-mono);
        font-size: 0.68rem;
        color: var(--trz-text-subtle);
        background: var(--trz-bg-subtle);
        border: 1px solid var(--trz-border);
        border-radius: 4px;
        padding: 0.08rem 0.3rem;
      }

      &:hover {
        background: var(--trz-bg-hover);
      }

      &.active {
        color: var(--trz-accent);
        background: var(--trz-accent-soft);
      }
    }

    .menu-divider {
      height: 1px;
      background: var(--trz-border);
      margin: 0.2rem 0.25rem;
    }

    .save-indicator {
      display: inline-flex;
      align-items: center;
      gap: 0.32rem;
      font-size: 0.72rem;
      font-weight: 500;
      padding: 0.18rem 0.48rem;
      border-radius: 999px;
      background: var(--trz-bg-subtle);
      color: var(--trz-text-muted);
      white-space: nowrap;

      .status-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--trz-text-subtle);
        flex-shrink: 0;
      }

      &[data-status="synced"] {
        color: var(--trz-success);
        .status-dot { background: var(--trz-success); }
      }
      &[data-status="saved_local"], &[data-status="idle"] {
        color: var(--trz-accent);
        .status-dot { background: var(--trz-accent); }
      }
      &[data-status="pending"], &[data-status="saving"] {
        color: var(--trz-warning);
        .status-dot { background: var(--trz-warning); }
      }
      &[data-status="error"], &[data-status="conflict"] {
        color: var(--trz-danger);
        .status-dot { background: var(--trz-danger); }
      }
    }

    .mobile-only {
      display: none;
    }

    .mobile-drawer {
      display: flex;
      flex-wrap: wrap;
      gap: 0.2rem;
      padding: 0.4rem 0.5rem;
      border-top: 1px solid var(--trz-border);
      background: var(--trz-bg-subtle);
      border-radius: 0 0 var(--trz-radius-sm) var(--trz-radius-sm);
    }

    @media (max-width: 767px) {
      .desktop-only,
      .hide-compact,
      .status-text {
        display: none;
      }

      .mobile-only {
        display: inline-flex;
      }

      .toolbar-primary {
        padding: 0.24rem 0.35rem;
        min-height: 40px;
      }

      .tb-btn {
        min-height: 34px;
        min-width: 32px;
        padding: 0.25rem 0.45rem;
        font-size: 0.8rem;

        &.icon-only {
          width: 34px;
        }
      }

      .save-indicator {
        padding: 0.28rem;
      }

      /* Dock compact bar cleanly above the virtual keyboard on touch devices */
      .toolbar-shell.is-kb-docked {
        position: fixed;
        left: 0;
        right: 0;
        top: auto;
        bottom: calc(var(--trz-kb-inset, 0px) + env(safe-area-inset-bottom, 0px));
        border-radius: 0;
        border-left: 0;
        border-right: 0;
        border-bottom: 0;
        z-index: 50;
      }
    }
  `,
})
export class PageEditorToolbarComponent {
  readonly subMode = input.required<EditSubMode>();
  readonly saveStatus = input.required<SaveStatus>();
  readonly statusLabel = input.required<string>();
  readonly findOpen = input<boolean>(false);
  readonly slashOpen = input<boolean>(false);
  readonly keyboardInset = input<number>(0);
  readonly activeStates = input.required<{
    h1: boolean;
    h2: boolean;
    h3: boolean;
    bold: boolean;
    italic: boolean;
    underline: boolean;
    strike: boolean;
    highlight: boolean;
    code: boolean;
    bulletList: boolean;
    orderedList: boolean;
    taskList: boolean;
    blockquote: boolean;
    codeBlock: boolean;
    table: boolean;
  }>();

  readonly subModeChange = output<EditSubMode>();
  readonly undo = output<void>();
  readonly redo = output<void>();
  readonly heading = output<1 | 2 | 3>();
  readonly format = output<FormatCommand>();
  readonly tableOp = output<TableCommand>();
  readonly insertTable = output<void>();
  readonly link = output<void>();
  readonly internalLink = output<void>();
  readonly toggleSlash = output<void>();
  readonly toggleFind = output<void>();
  readonly extractSelection = output<void>();
  readonly mergePage = output<void>();
  readonly sourceSnippet = output<SourceSnippetKind>();

  protected readonly overflowOpen = signal(false);
  protected readonly drawerOpen = signal(false);

  @HostListener('document:click')
  protected onDocClick(): void {
    if (this.overflowOpen()) {
      this.overflowOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.overflowOpen()) this.overflowOpen.set(false);
    if (this.drawerOpen()) this.drawerOpen.set(false);
  }
}
