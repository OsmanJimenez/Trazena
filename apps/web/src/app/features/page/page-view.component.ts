import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { ResolvedRouteResult } from '@trazena/shared';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import { AtralumeDialog } from '@osmanjimenez/atralume/dialog';
import { AtralumeEmptyState } from '@osmanjimenez/atralume/empty-state';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { AtralumeIconButton } from '@osmanjimenez/atralume/icon-button';
import { AtralumeSnackbar } from '@osmanjimenez/atralume/snackbar';
import { KnowledgeMetaService } from '../../core/knowledge/knowledge-meta.service';
import { KnowledgeHealthService } from '../../core/productivity/knowledge-health.service';
import { KnowledgeStore } from '../../core/state/knowledge.store';
import { TrazenaDialogsService } from '../../core/ui/trazena-dialogs.service';
import { WorkspaceTabsService } from '../../core/workspace/workspace-tabs.service';
import { PageExportDialogComponent, type ExportDialogData } from '../export/page-export-dialog.component';
import { PageBreadcrumbsComponent } from './page-breadcrumbs.component';
import { PageEditorComponent } from './page-editor.component';
import { PageHistoryPanelComponent } from './page-history-panel.component';
import { PageKnowledgePanelComponent } from './page-knowledge-panel.component';

@Component({
  selector: 'trz-page-view',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    AtralumeButton,
    AtralumeEmptyState,
    AtralumeIcon,
    AtralumeIconButton,
    PageBreadcrumbsComponent,
    PageEditorComponent,
    PageHistoryPanelComponent,
    PageKnowledgePanelComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (notFound()) {
      <atr-empty-state
        title="Página no encontrada"
        description="La ruta solicitada no existe o fue eliminada."
      />
    } @else if (resolved(); as data) {
      @if (data.page; as page) {
        <div
          class="doc-workspace"
          [class.is-wide]="wideMode()"
          [class.has-inspector]="knowledgeOpen()"
        >
          <!-- Single-row consolidated document header -->
          <div class="doc-header-bar">
            <div class="doc-header-crumbs">
              <trz-page-breadcrumbs [segments]="data.breadcrumbs" />
            </div>

            <div class="doc-header-controls">
              <button
                atrButton
                type="button"
                size="small"
                [appearance]="editing() ? 'outlined' : 'filled'"
                [title]="editing() ? 'Finalizar edición y volver a lectura' : 'Editar documento (E)'"
                (click)="toggleEditing()"
              >
                <atr-icon [name]="editing() ? 'eye' : 'edit'" size="small" />
                <span>{{ editing() ? 'Lectura' : 'Editar' }}</span>
              </button>

              <button
                atrIconButton
                type="button"
                appearance="standard"
                size="small"
                class="doc-icon-btn"
                [class.is-fav]="meta.isFavorite(page.id)"
                [title]="meta.isFavorite(page.id) ? 'Quitar de favoritos' : 'Añadir a favoritos'"
                [attr.aria-pressed]="meta.isFavorite(page.id)"
                aria-label="Favorito"
                (click)="toggleFavorite(page.id)"
              >
                <atr-icon name="star" size="small" />
              </button>

              <button
                atrIconButton
                type="button"
                appearance="standard"
                size="small"
                class="doc-icon-btn desktop-only"
                [class.is-active]="wideMode()"
                [title]="wideMode() ? 'Cambiar a ancho de lectura estándar' : 'Expandir a ancho completo'"
                [attr.aria-pressed]="wideMode()"
                aria-label="Alternar ancho de página"
                (click)="toggleWideMode()"
              >
                <atr-icon [name]="wideMode() ? 'minimize-2' : 'maximize-2'" size="small" />
              </button>

              <button
                atrIconButton
                type="button"
                appearance="standard"
                size="small"
                class="doc-icon-btn"
                [class.is-active]="knowledgeOpen()"
                [title]="knowledgeOpen() ? 'Ocultar propiedades e índice' : 'Propiedades, TOC y backlinks'"
                [attr.aria-pressed]="knowledgeOpen()"
                aria-label="Propiedades e índice"
                (click)="knowledgeOpen.set(!knowledgeOpen())"
              >
                <atr-icon name="panel-right" size="small" />
              </button>

              <div class="doc-menu-wrap">
                <button
                  atrIconButton
                  type="button"
                  appearance="standard"
                  size="small"
                  class="doc-icon-btn"
                  [class.is-active]="actionsMenuOpen()"
                  [attr.aria-expanded]="actionsMenuOpen()"
                  aria-haspopup="menu"
                  title="Más acciones del documento"
                  aria-label="Más acciones del documento"
                  (click)="actionsMenuOpen.update(v => !v); $event.stopPropagation()"
                >
                  <atr-icon name="more-horizontal" size="small" />
                </button>

                @if (actionsMenuOpen()) {
                  <div class="doc-overflow-menu" role="menu" (click)="$event.stopPropagation()">
                    <button type="button" class="doc-menu-item" role="menuitem" (click)="triggerInPageFind(); actionsMenuOpen.set(false)">
                      <atr-icon name="search" size="small" />
                      <span>Buscar en este documento</span>
                    </button>
                    <button type="button" class="doc-menu-item" role="menuitem" (click)="createSubpage(); actionsMenuOpen.set(false)">
                      <atr-icon name="plus" size="small" />
                      <span>Nueva subpágina</span>
                    </button>
                    <button type="button" class="doc-menu-item desktop-only" role="menuitem" (click)="openInSplit(page, data.canonicalPath); actionsMenuOpen.set(false)">
                      <atr-icon name="columns" size="small" />
                      <span>Abrir en vista dividida</span>
                    </button>
                    <button type="button" class="doc-menu-item" role="menuitem" (click)="historyOpen.set(!historyOpen()); actionsMenuOpen.set(false)">
                      <atr-icon name="history" size="small" />
                      <span>Historial de versiones</span>
                    </button>
                    <button type="button" class="doc-menu-item" role="menuitem" (click)="openExport(page); actionsMenuOpen.set(false)">
                      <atr-icon name="download" size="small" />
                      <span>Exportar documento</span>
                    </button>

                    <div class="doc-menu-sep"></div>

                    <button type="button" class="doc-menu-item" role="menuitem" (click)="markAsReviewed(page); actionsMenuOpen.set(false)">
                      <atr-icon name="check" size="small" />
                      <span>Marcar como revisado</span>
                    </button>
                    <button type="button" class="doc-menu-item" role="menuitem" (click)="saveAsTemplate(page); actionsMenuOpen.set(false)">
                      <atr-icon name="layers" size="small" />
                      <span>Guardar como plantilla</span>
                    </button>
                    <button type="button" class="doc-menu-item" role="menuitem" (click)="renameSlug(); actionsMenuOpen.set(false)">
                      <atr-icon name="link" size="small" />
                      <span>Editar ruta (slug)</span>
                    </button>
                    <button type="button" class="doc-menu-item" role="menuitem" (click)="duplicatePage(); actionsMenuOpen.set(false)">
                      <atr-icon name="copy" size="small" />
                      <span>Duplicar página</span>
                    </button>
                    <button type="button" class="doc-menu-item" role="menuitem" (click)="toggleMovePanel(); actionsMenuOpen.set(false)">
                      <atr-icon name="move" size="small" />
                      <span>Mover página</span>
                    </button>

                    <div class="doc-menu-sep"></div>

                    <button type="button" class="doc-menu-item" role="menuitem" (click)="archivePage(); actionsMenuOpen.set(false)">
                      <atr-icon name="archive" size="small" />
                      <span>Archivar</span>
                    </button>
                    <button type="button" class="doc-menu-item is-danger" role="menuitem" (click)="trashPage(); actionsMenuOpen.set(false)">
                      <atr-icon name="trash" size="small" />
                      <span>Enviar a papelera</span>
                    </button>
                  </div>
                }
              </div>
            </div>
          </div>

          <div class="doc-body-layout">
            <div class="doc-main-column">
              @if (moveOpen()) {
                <div class="move-panel">
                  <strong>Mover página</strong>
                  <div class="move-controls">
                    <label>
                      <span>Espacio destino</span>
                      <select [ngModel]="moveTargetWsId()" (ngModelChange)="moveTargetWsId.set($event); moveTargetParentId.set('')">
                        @for (ws of orgWorkspaces(); track ws.id) {
                          <option [value]="ws.id">{{ ws.name }}</option>
                        }
                      </select>
                    </label>
                    <label>
                      <span>Página padre</span>
                      <select [ngModel]="moveTargetParentId()" (ngModelChange)="moveTargetParentId.set($event)">
                        <option value="">(Raíz del espacio)</option>
                        @for (candidate of moveCandidates(); track candidate.id) {
                          <option [value]="candidate.id">{{ candidate.title }}</option>
                        }
                      </select>
                    </label>
                    <div class="move-btns">
                      <button atrButton type="button" size="small" appearance="filled" (click)="confirmMove()">Mover aquí</button>
                      <button atrButton type="button" size="small" appearance="text" (click)="moveOpen.set(false)">Cancelar</button>
                    </div>
                  </div>
                </div>
              }

              @if (historyOpen()) {
                <trz-page-history-panel
                  [pageId]="page.id"
                  [currentMarkdown]="page.content.markdown"
                  (closed)="historyOpen.set(false)"
                  (restored)="onHistoryRestored($event)"
                />
              }

              @if (knowledgeOpen()) {
                <div class="inspector-inline">
                  <trz-page-knowledge-panel [page]="page" [markdown]="page.content.markdown" />
                </div>
              }

              <header class="doc-title-block">
                @if (editing()) {
                  <input
                    class="doc-title-input"
                    type="text"
                    placeholder="Sin título"
                    [ngModel]="titleDraft()"
                    (ngModelChange)="titleDraft.set($event)"
                    (blur)="commitTitle()"
                    (keydown.enter)="commitTitle()"
                    aria-label="Título de la página"
                  />
                } @else {
                  <h1 class="doc-title-read" (dblclick)="editing.set(true)">{{ page.title }}</h1>
                }
              </header>

              <trz-page-editor
                [pageId]="page.id"
                [pageTitle]="page.title"
                [initialMarkdown]="page.content.markdown"
                [revision]="page.revision"
                [editing]="editing()"
                [wideMode]="wideMode()"
                [targetHeading]="targetHeading()"
                [initialFindQuery]="initialFindQuery()"
                [findTrigger]="findTrigger()"
                (saved)="onContentSaved($event)"
                (requestEdit)="editing.set(true)"
              />

              @if (childPages().length > 0) {
                <section class="subpages-section">
                  <h2>Subpáginas ({{ childPages().length }})</h2>
                  <div class="subpages-grid">
                    @for (child of childPages(); track child.id) {
                      <a class="subpage-card" [routerLink]="store.getCanonicalPath(child.id)">
                        <atr-icon [name]="child.icon || 'file-text'" size="small" />
                        <span>{{ child.title }}</span>
                      </a>
                    }
                  </div>
                </section>
              }
            </div>

            @if (knowledgeOpen()) {
              <aside class="inspector-rail" aria-label="Propiedades e índice del documento">
                <trz-page-knowledge-panel [page]="page" [markdown]="page.content.markdown" />
              </aside>
            }
          </div>
        </div>
      }
    }
  `,
  styles: `
    .doc-workspace {
      width: 100%;
      max-width: 1120px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 0.9rem;
      transition: max-width 180ms ease;

      &.is-wide {
        max-width: 1560px;
      }

      &.has-inspector {
        max-width: 1420px;
      }

      &.is-wide.has-inspector {
        max-width: 100%;
      }
    }

    .doc-header-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.6rem;
      min-height: 38px;
      padding-bottom: 0.5rem;
      border-bottom: 1px solid var(--trz-border);
    }

    .doc-header-crumbs {
      flex: 1;
      min-width: 0;
      overflow: hidden;
    }

    .doc-header-controls {
      display: flex;
      align-items: center;
      gap: 0.25rem;
      flex-shrink: 0;
    }

    .doc-icon-btn {
      &.is-active {
        background: var(--trz-accent-soft) !important;
        color: var(--trz-accent) !important;
      }
      &.is-fav {
        color: var(--trz-warning) !important;
      }
    }

    .doc-menu-wrap {
      position: relative;
    }

    .doc-overflow-menu {
      position: absolute;
      top: calc(100% + 6px);
      right: 0;
      min-width: 224px;
      max-height: min(72dvh, 420px);
      overflow-y: auto;
      padding: 0.3rem;
      border: 1px solid var(--trz-border-strong);
      border-radius: var(--trz-radius-md);
      background: var(--trz-bg-elevated);
      box-shadow: var(--trz-shadow-md);
      display: flex;
      flex-direction: column;
      gap: 0.08rem;
      z-index: 40;
    }

    .doc-menu-item {
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--trz-text);
      font: inherit;
      font-size: 0.82rem;
      padding: 0.45rem 0.6rem;
      border-radius: var(--trz-radius-sm);
      display: flex;
      align-items: center;
      gap: 0.55rem;
      cursor: pointer;
      text-align: left;
      width: 100%;

      &:hover {
        background: var(--trz-bg-hover);
      }

      &.is-danger {
        color: var(--trz-danger);
        &:hover {
          background: color-mix(in srgb, var(--trz-danger) 10%, transparent);
        }
      }
    }

    .doc-menu-sep {
      height: 1px;
      background: var(--trz-border);
      margin: 0.22rem 0.25rem;
    }

    .doc-body-layout {
      display: flex;
      align-items: flex-start;
      gap: 1.75rem;
      width: 100%;
      min-width: 0;
    }

    .doc-main-column {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 0.9rem;
    }

    .inspector-inline {
      display: block;
    }

    .inspector-rail {
      display: none;
    }

    @media (min-width: 1200px) {
      .inspector-inline {
        display: none;
      }

      .inspector-rail {
        display: block;
        width: 290px;
        flex-shrink: 0;
        position: sticky;
        top: 0.5rem;
        max-height: calc(100dvh - 110px);
        overflow-y: auto;
      }
    }

    .doc-title-block {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }

    .doc-title-read {
      margin: 0;
      color: var(--trz-text);
      font-size: clamp(1.55rem, 2.8vw, 2.2rem);
      font-weight: 740;
      letter-spacing: -0.03em;
      line-height: 1.2;
      word-break: break-word;
    }

    .doc-title-input {
      width: 100%;
      border: 0;
      outline: none;
      background: transparent;
      color: var(--trz-text);
      font-family: inherit;
      font-size: clamp(1.55rem, 2.8vw, 2.2rem);
      font-weight: 740;
      letter-spacing: -0.03em;
      line-height: 1.2;
      padding: 0;
    }

    .doc-meta-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.74rem;
      color: var(--trz-text-subtle);
    }

    .slug-value {
      font-family: var(--trz-font-mono);
      background: var(--trz-bg-subtle);
      padding: 0.12rem 0.42rem;
      border-radius: 4px;
      max-width: 100%;
      overflow-x: auto;
    }

    .slug-edit-btn {
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--trz-accent);
      font: inherit;
      cursor: pointer;
      padding: 0;
      &:hover { text-decoration: underline; }
    }

    .move-panel {
      padding: 0.85rem 1rem;
      border: 1px solid var(--trz-border);
      border-radius: var(--trz-radius-md);
      background: var(--trz-bg-subtle);
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
      font-size: 0.84rem;
    }

    .move-controls {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: 0.75rem;

      label {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        font-size: 0.78rem;
        color: var(--trz-text-muted);
      }

      select {
        height: 34px;
        min-width: 180px;
      }
    }

    .move-btns {
      display: flex;
      gap: 0.35rem;
    }

    .subpages-section {
      margin-top: 0.5rem;
      padding-top: 0.9rem;
      border-top: 1px solid var(--trz-border);

      h2 {
        font-size: 0.74rem;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--trz-text-subtle);
        margin: 0 0 0.65rem;
      }
    }

    .subpages-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
      gap: 0.55rem;
    }

    .subpage-card {
      display: flex;
      align-items: center;
      gap: 0.55rem;
      padding: 0.65rem 0.85rem;
      border: 1px solid var(--trz-border);
      border-radius: var(--trz-radius-sm);
      background: var(--trz-bg-elevated);
      color: var(--trz-text);
      text-decoration: none;
      font-size: 0.86rem;
      font-weight: 500;
      transition: border-color 140ms ease, background 140ms ease;

      &:hover {
        border-color: var(--trz-border-strong);
        background: var(--trz-bg-subtle);
      }
    }

    @media (max-width: 767px) {
      .desktop-only,
      button[atrIconButton].desktop-only {
        display: none !important;
      }

      .doc-workspace {
        gap: 0.65rem;
      }

      .doc-header-bar {
        padding-bottom: 0.4rem;
      }
    }
  `,
})
export class PageViewComponent {
  protected readonly store = inject(KnowledgeStore);
  protected readonly meta = inject(KnowledgeMetaService);
  private readonly health = inject(KnowledgeHealthService);
  private readonly tabs = inject(WorkspaceTabsService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly snackbar = inject(AtralumeSnackbar);
  private readonly dialogs = inject(TrazenaDialogsService);
  private readonly dialog = inject(AtralumeDialog);

  protected readonly resolved = signal<ResolvedRouteResult | null>(null);
  protected readonly notFound = signal(false);
  protected readonly titleDraft = signal('');
  protected readonly editing = signal(false);
  protected readonly wideMode = signal(this.readWidePref());
  protected readonly actionsMenuOpen = signal(false);
  protected readonly moveOpen = signal(false);
  protected readonly historyOpen = signal(false);
  protected readonly knowledgeOpen = signal(false);
  protected readonly moveTargetWsId = signal('');
  protected readonly moveTargetParentId = signal('');
  protected readonly targetHeading = signal<string | null>(null);
  protected readonly initialFindQuery = signal<string | null>(null);
  protected readonly findTrigger = signal(0);

  protected readonly childPages = computed(() => {
    const page = this.resolved()?.page;
    if (!page) return [];
    return this.store
      .getPagesForWorkspace(page.workspaceId)
      .filter((p) => p.parentId === page.id);
  });

  protected readonly orgWorkspaces = computed(() => {
    const org = this.resolved()?.organization;
    return org ? this.store.getWorkspacesForOrg(org.id) : [];
  });

  protected readonly moveCandidates = computed(() => {
    const page = this.resolved()?.page;
    const wsId = this.moveTargetWsId();
    if (!page || !wsId) return [];
    return this.store
      .getPagesForWorkspace(wsId)
      .filter((p) => p.id !== page.id);
  });

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const orgSlug = params.get('orgSlug') ?? '';
      const wsSlug = params.get('wsSlug') ?? '';
      const pagePath = params.get('pagePath') ?? '';
      void this.load(orgSlug, wsSlug, pagePath);
    });

    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((qp) => {
      this.targetHeading.set(qp.get('h'));
      this.initialFindQuery.set(qp.get('q'));
    });
  }

  protected triggerInPageFind(): void {
    this.findTrigger.update((n) => n + 1);
  }

  @HostListener('document:click')
  protected onDocClick(): void {
    if (this.actionsMenuOpen()) {
      this.actionsMenuOpen.set(false);
    }
  }

  @HostListener('document:keydown', ['$event'])
  protected onDocKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && this.actionsMenuOpen()) {
      this.actionsMenuOpen.set(false);
      return;
    }
    if (
      !this.editing() &&
      event.key.toLowerCase() === 'e' &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName ?? '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      if (this.resolved()?.page) {
        event.preventDefault();
        this.editing.set(true);
      }
    }
  }

  private async load(orgSlug: string, wsSlug: string, pagePath: string): Promise<void> {
    this.notFound.set(false);
    this.moveOpen.set(false);
    this.actionsMenuOpen.set(false);
    const segments = pagePath.split('/').filter(Boolean);
    const res = await this.store.resolveRoute(orgSlug, wsSlug, segments);
    if (!res?.page) {
      this.resolved.set(null);
      this.notFound.set(true);
      return;
    }

    if (res.redirectedFromAlias) {
      await this.router.navigateByUrl(res.canonicalPath, { replaceUrl: true });
      return;
    }

    this.resolved.set(res);
    this.titleDraft.set(res.page.title);
    // Open empty/newly created pages directly in edit mode; existing pages in clean read mode
    this.editing.set(!res.page.content.markdown.trim());
    await this.meta.initialize();
    void this.meta.recordRecentVisit(res.page.id);
    this.tabs.openPageInTab(res.page, res.canonicalPath, { pane: 'left', activate: true });
  }

  protected toggleEditing(): void {
    if (this.editing()) {
      void this.commitTitle();
    }
    this.editing.update((v) => !v);
  }

  protected toggleWideMode(): void {
    this.wideMode.update((v) => {
      const next = !v;
      try {
        localStorage.setItem('trazena_doc_wide_mode', next ? '1' : '0');
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  }

  private readWidePref(): boolean {
    try {
      return localStorage.getItem('trazena_doc_wide_mode') === '1';
    } catch {
      return false;
    }
  }

  protected openInSplit(page: { id: string; title: string; icon: string | null }, canonicalPath: string): void {
    this.tabs.splitRight(page, canonicalPath);
  }

  protected async markAsReviewed(page: Parameters<KnowledgeHealthService['markPageReviewed']>[0]): Promise<void> {
    await this.health.markPageReviewed(page);
    this.snackbar.open({
      message: 'Documento marcado como revisado hoy (sin alterar historial).',
      tone: 'success',
    });
  }

  protected async toggleFavorite(pageId: string): Promise<void> {
    const added = await this.meta.toggleFavorite(pageId);
    this.snackbar.open({
      message: added ? 'Añadida a favoritos.' : 'Quitada de favoritos.',
      tone: 'info',
    });
  }

  protected openExport(page: { id: string; title: string }): void {
    const data: ExportDialogData = {
      defaultScope: 'page',
      allowSubtreeToggle: true,
      targetIds: [page.id],
      title: page.title,
    };
    this.dialog.open(PageExportDialogComponent, {
      data,
      size: 'm',
      closable: false,
    });
  }

  protected async saveAsTemplate(page: {
    organizationId: string;
    title: string;
    content: { markdown: string };
  }): Promise<void> {
    const name = await this.dialogs.prompt({
      title: 'Guardar como plantilla',
      label: 'Nombre de la plantilla reutilizable',
      initialValue: page.title,
      confirmText: 'Guardar plantilla',
    });
    if (!name) return;
    await this.meta.saveTemplate({
      organizationId: page.organizationId,
      name,
      category: 'Personalizada',
      description: `Plantilla creada a partir de "${page.title}".`,
      markdown: page.content.markdown,
    });
    this.snackbar.open({
      message: `Plantilla "${name}" guardada en /templates.`,
      tone: 'success',
    });
  }

  protected async commitTitle(): Promise<void> {
    const page = this.resolved()?.page;
    const next = this.titleDraft().trim();
    if (!page || !next || next === page.title) return;
    await this.store.updatePageMeta(page.id, { title: next });
    const current = this.resolved();
    if (current?.page) {
      this.resolved.set({
        ...current,
        page: { ...current.page, title: next },
        breadcrumbs: current.breadcrumbs.map((b) =>
          b.id === page.id ? { ...b, label: next } : b,
        ),
      });
    }
  }

  protected async renameSlug(): Promise<void> {
    const page = this.resolved()?.page;
    if (!page) return;
    const next = await this.dialogs.prompt({
      title: 'Editar ruta (slug)',
      label: 'Nuevo slug URL (la ruta anterior seguirá redirigiendo)',
      initialValue: page.slug,
      confirmText: 'Actualizar',
    });
    if (!next || next === page.slug) return;
    await this.store.updatePageMeta(page.id, { slug: next });
    const newPath = this.store.getCanonicalPath(page.id);
    this.snackbar.open({ message: 'Ruta actualizada con alias de redirección.', tone: 'success' });
    await this.router.navigateByUrl(newPath, { replaceUrl: true });
  }

  protected async createSubpage(): Promise<void> {
    const page = this.resolved()?.page;
    if (!page) return;
    const title = await this.dialogs.prompt({
      title: 'Nueva subpágina',
      label: 'Título de la subpágina',
      placeholder: 'Ej. Detalles técnicos…',
      confirmText: 'Crear',
    });
    if (!title) return;
    const created = await this.store.createPage({
      organizationId: page.organizationId,
      workspaceId: page.workspaceId,
      parentId: page.id,
      title,
    });
    const path = this.store.getCanonicalPath(created.id);
    this.snackbar.open({ message: `Subpágina "${created.title}" creada.`, tone: 'success' });
    await this.router.navigateByUrl(path);
  }

  protected async duplicatePage(): Promise<void> {
    const page = this.resolved()?.page;
    if (!page) return;
    const copy = await this.store.duplicatePage(page.id);
    const path = this.store.getCanonicalPath(copy.id);
    this.snackbar.open({ message: `Página duplicada como "${copy.title}".`, tone: 'success' });
    await this.router.navigateByUrl(path);
  }

  protected toggleMovePanel(): void {
    const page = this.resolved()?.page;
    if (!page) return;
    this.moveTargetWsId.set(page.workspaceId);
    this.moveTargetParentId.set(page.parentId ?? '');
    this.moveOpen.update((v) => !v);
  }

  protected async confirmMove(): Promise<void> {
    const page = this.resolved()?.page;
    if (!page) return;
    try {
      await this.store.movePage(page.id, {
        targetWorkspaceId: this.moveTargetWsId(),
        targetParentId: this.moveTargetParentId() || null,
      });
      this.moveOpen.set(false);
      const newPath = this.store.getCanonicalPath(page.id);
      this.snackbar.open({ message: 'Página movida correctamente.', tone: 'success' });
      await this.router.navigateByUrl(newPath, { replaceUrl: true });
    } catch (err) {
      this.snackbar.open({
        message: err instanceof Error ? err.message : 'No se pudo mover la página.',
        tone: 'error',
      });
    }
  }

  protected async archivePage(): Promise<void> {
    const data = this.resolved();
    if (!data?.page || !data.workspace) return;
    await this.store.updatePageMeta(data.page.id, { status: 'archived' });
    this.snackbar.open({ message: 'Página archivada.', tone: 'info' });
    await this.router.navigate(['/o', data.organization.slug, data.workspace.slug]);
  }

  protected async trashPage(): Promise<void> {
    const data = this.resolved();
    if (!data?.page || !data.workspace) return;
    const ok = await this.dialogs.confirm({
      title: 'Enviar a papelera',
      message: `¿Enviar "${data.page.title}" y sus subpáginas a la papelera?`,
      confirmText: 'Enviar a papelera',
      danger: true,
    });
    if (!ok) return;
    await this.store.deletePage(data.page.id, false);
    this.snackbar.open({ message: 'Página enviada a la papelera.', tone: 'warning' });
    await this.router.navigate(['/o', data.organization.slug, data.workspace.slug]);
  }

  protected onContentSaved(ev: { revision: number; markdown: string }): void {
    const current = this.resolved();
    if (!current?.page) return;
    this.resolved.set({
      ...current,
      page: {
        ...current.page,
        revision: ev.revision,
        content: { ...current.page.content, markdown: ev.markdown },
      },
    });
  }

  protected onHistoryRestored(ev: { revision: number; markdown: string }): void {
    this.onContentSaved(ev);
    const data = this.resolved();
    if (data) {
      // Force reload of editor content with restored snapshot
      void this.router.navigateByUrl('/', { skipLocationChange: true }).then(() =>
        this.router.navigateByUrl(data.canonicalPath),
      );
    }
  }
}
