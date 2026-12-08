import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import type { SearchResultItem } from '@trazena/shared';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import { AtralumeDialog } from '@osmanjimenez/atralume/dialog';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { AtralumeIconButton } from '@osmanjimenez/atralume/icon-button';
import { AtralumeSnackbar } from '@osmanjimenez/atralume/snackbar';
import { AuthService } from '../core/auth/auth.service';
import { KnowledgeMetaService } from '../core/knowledge/knowledge-meta.service';
import { DailyNotesService } from '../core/productivity/daily-notes.service';
import { RemindersService } from '../core/productivity/reminders.service';
import { ShortcutsService } from '../core/productivity/shortcuts.service';
import { KnowledgeStore } from '../core/state/knowledge.store';
import { ThemeService } from '../core/state/theme.service';
import { TrazenaSyncService } from '../core/sync/trazena-sync.service';
import { TrazenaUpdateService } from '../core/update/trazena-update.service';
import { TrazenaDialogsService } from '../core/ui/trazena-dialogs.service';
import { WorkspaceTabsService } from '../core/workspace/workspace-tabs.service';
import { CommandPaletteDialogComponent } from '../features/commands/command-palette-dialog.component';
import { type PageDropEvent, PageTreeComponent } from '../features/page/page-tree.component';
import { SidebarTreeService } from '../features/page/sidebar-tree.service';
import { QuickSearchDialogComponent } from '../features/search/quick-search-dialog.component';
import { SplitPanePreviewComponent } from '../features/workspace/split-pane-preview.component';
import { WorkspaceTabsBarComponent } from '../features/workspace/workspace-tabs-bar.component';

@Component({
  selector: 'trz-app-shell',
  standalone: true,
  imports: [
    FormsModule,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    AtralumeButton,
    AtralumeIcon,
    AtralumeIconButton,
    PageTreeComponent,
    WorkspaceTabsBarComponent,
    SplitPanePreviewComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="shell" [class.sidebar-closed]="!sidebarOpen()" [class.is-mobile]="isMobile()">
      @if (isMobile() && sidebarOpen()) {
        <div class="sidebar-backdrop" (click)="sidebarOpen.set(false)" aria-hidden="true"></div>
      }

      <aside class="sidebar" aria-label="Navegación principal">
        <div class="sidebar-header">
          <a routerLink="/" class="brand" (click)="closeOnMobile()">
            <span class="brand-mark">T</span>
            <span class="brand-name">Trazena</span>
          </a>
          <button
            atrIconButton
            type="button"
            appearance="standard"
            size="small"
            aria-label="Ocultar panel lateral"
            (click)="toggleSidebar(false)"
          >
            <atr-icon name="sidebar" size="small" />
          </button>
        </div>

        <div class="org-switcher">
          <div class="switcher-row">
            <select
              id="trz-org-select"
              class="org-select"
              aria-label="Organización activa"
              [ngModel]="selectedOrgId()"
              (ngModelChange)="selectOrg($event)"
            >
              @for (org of store.activeOrganizations(); track org.id) {
                <option [value]="org.id">{{ org.name }}</option>
              }
            </select>
            <button
              atrIconButton
              type="button"
              appearance="standard"
              size="small"
              title="Nueva organización"
              aria-label="Nueva organización"
              (click)="quickCreateOrg()"
            >
              <atr-icon name="plus" size="small" />
            </button>
          </div>
        </div>

        <div class="search-box">
          <atr-icon name="search" size="small" />
          <input
            type="search"
            placeholder="Filtrar árbol…"
            [ngModel]="searchQuery()"
            (ngModelChange)="onSearch($event)"
          />
          <button
            type="button"
            class="kbd-btn"
            title="Búsqueda rápida global (Ctrl+K)"
            (click)="openQuickSearch()"
          >
            Ctrl+K
          </button>
        </div>

        <div class="primary-nav" role="navigation" aria-label="Navegación global">
          <a routerLink="/" routerLinkActive="is-active" [routerLinkActiveOptions]="{ exact: true }" class="nav-row-link" (click)="closeOnMobile()">
            <atr-icon name="layers" size="small" />
            <span>Inicio</span>
          </a>
          <a routerLink="/explore" routerLinkActive="is-active" class="nav-row-link" (click)="closeOnMobile()">
            <atr-icon name="search" size="small" />
            <span>Explorar</span>
          </a>
          <a routerLink="/daily" routerLinkActive="is-active" class="nav-row-link" (click)="closeOnMobile()">
            <atr-icon name="book" size="small" />
            <span>Diario</span>
          </a>
          <a routerLink="/reminders" routerLinkActive="is-active" class="nav-row-link" (click)="closeOnMobile()">
            <atr-icon name="info" size="small" />
            <span>Recordatorios</span>
            @if (reminders.overdueReminders().length > 0) {
              <span class="mini-badge">{{ reminders.overdueReminders().length }}</span>
            }
          </a>
        </div>

        @if (searchQuery().trim().length >= 2) {
          <div class="search-results">
            <div class="section-label">Resultados ({{ searchResults().length }})</div>
            @for (item of searchResults(); track item.pageId) {
              <a
                class="search-item"
                [routerLink]="item.canonicalPath"
                (click)="searchQuery.set(''); searchResults.set([]); closeOnMobile()"
              >
                <span class="search-item-title">{{ item.title }}</span>
                <span class="search-item-path">{{ item.canonicalPath }}</span>
              </a>
            } @empty {
              <p class="empty-hint">Sin coincidencias.</p>
            }
          </div>
        } @else {
          <nav class="sidebar-scroll">
            @if (favoritePages().length > 0) {
              <div class="section-header">
                <span class="section-label">★ Favoritos</span>
              </div>
              <div class="mini-list">
                @for (fav of favoritePages(); track fav.id) {
                  <a class="mini-page-link" [routerLink]="fav.path" (click)="closeOnMobile()">
                    <atr-icon name="file-text" size="small" />
                    <span>{{ fav.title }}</span>
                  </a>
                }
              </div>
            }

            @if (recentPages().length > 0) {
              <div class="section-header">
                <span class="section-label">Recientes</span>
              </div>
              <div class="mini-list">
                @for (rec of recentPages(); track rec.id) {
                  <a class="mini-page-link" [routerLink]="rec.path" (click)="closeOnMobile()">
                    <atr-icon name="file-text" size="small" />
                    <span>{{ rec.title }}</span>
                  </a>
                }
              </div>
            }

            @if (activeOrg(); as org) {
              <div class="section-header">
                <a [routerLink]="['/o', org.slug]" class="section-link" (click)="closeOnMobile()">
                  Espacios
                </a>
                <div class="section-actions">
                  @if (activeWorkspaces().length > 0) {
                    <button
                      type="button"
                      class="mini-action"
                      [title]="hasAnyExpandedTree() ? 'Contraer todos los niveles' : 'Expandir todos los niveles'"
                      [attr.aria-label]="hasAnyExpandedTree() ? 'Contraer todos los niveles' : 'Expandir todos los niveles'"
                      (click)="toggleCollapseAllLevels()"
                    >
                      <atr-icon
                        [name]="hasAnyExpandedTree() ? 'chevron-down' : 'chevron-right'"
                        size="small"
                      />
                    </button>
                  }
                  <button
                    type="button"
                    class="mini-action"
                    title="Nuevo espacio"
                    aria-label="Nuevo espacio"
                    (click)="quickCreateWorkspace(org.id)"
                  >
                    <atr-icon name="plus" size="small" />
                  </button>
                </div>
              </div>

              @for (ws of activeWorkspaces(); track ws.id) {
                <div class="ws-block">
                  <div
                    class="ws-row"
                    [class.is-dragging]="treeState.draggingWorkspaceId() === ws.id"
                    [class.drop-before]="isWorkspaceDropTarget(ws.id, 'before')"
                    [class.drop-inside]="isWorkspaceDropTarget(ws.id, 'inside')"
                    [class.drop-after]="isWorkspaceDropTarget(ws.id, 'after')"
                    draggable="true"
                    (dragstart)="onWorkspaceDragStart($event, ws.id, ws.name)"
                    (dragover)="onWorkspaceDragOver($event, ws.id)"
                    (dragleave)="onWorkspaceDragLeave($event, ws.id)"
                    (drop)="onWorkspaceDrop($event, ws.id)"
                    (dragend)="treeState.clearDrag()"
                  >
                    <button
                      type="button"
                      class="ws-toggle"
                      [attr.aria-expanded]="treeState.isWorkspaceExpanded(ws.id)"
                      [attr.aria-label]="treeState.isWorkspaceExpanded(ws.id) ? 'Contraer espacio' : 'Expandir espacio'"
                      (click)="treeState.toggleWorkspace(ws.id); $event.stopPropagation()"
                    >
                      <atr-icon
                        [name]="treeState.isWorkspaceExpanded(ws.id) ? 'chevron-down' : 'chevron-right'"
                        size="small"
                      />
                    </button>
                    <a
                      class="ws-link"
                      [routerLink]="['/o', org.slug, ws.slug]"
                      routerLinkActive="is-active"
                      [routerLinkActiveOptions]="{ exact: true }"
                      draggable="false"
                      (click)="closeOnMobile()"
                    >
                      <atr-icon [name]="ws.icon || 'book'" size="small" />
                      <span class="ws-name">{{ ws.name }}</span>
                      @if (!treeState.isWorkspaceExpanded(ws.id) && store.getPageTree(ws.id).length > 0) {
                        <span class="ws-count" title="Páginas en este espacio">
                          {{ store.getPageTree(ws.id).length }}
                        </span>
                      }
                    </a>
                    <button
                      type="button"
                      class="mini-action"
                      title="Nueva página raíz"
                      aria-label="Nueva página raíz"
                      (click)="quickCreatePage(org.id, ws.id, null); $event.stopPropagation()"
                    >
                      <atr-icon name="plus" size="small" />
                    </button>
                  </div>

                  @if (treeState.isWorkspaceExpanded(ws.id)) {
                    <trz-page-tree
                      [nodes]="store.getPageTree(ws.id)"
                      [basePath]="'/o/' + org.slug + '/' + ws.slug"
                      (createChild)="quickCreatePage(org.id, ws.id, $event.id)"
                      (pageSelected)="closeOnMobile()"
                      (pageDropped)="onPageDropped($event)"
                    />
                  }
                </div>
              } @empty {
                <p class="empty-hint">Crea tu primer espacio para organizar páginas.</p>
              }
            } @else {
              <div class="empty-org">
                <p class="empty-hint">No tienes organizaciones activas.</p>
                <button atrButton type="button" size="small" (click)="quickCreateOrg()">
                  Crear organización
                </button>
              </div>
            }
              <div class="section-header tools-header">
                <span class="section-label">Herramientas</span>
              </div>
              <div class="mini-list">
                <a routerLink="/templates" routerLinkActive="is-active" class="mini-page-link" (click)="closeOnMobile()">
                  <atr-icon name="file-text" size="small" />
                  <span>Plantillas</span>
                </a>
                <a routerLink="/import" routerLinkActive="is-active" class="mini-page-link" (click)="closeOnMobile()">
                  <atr-icon name="plus" size="small" />
                  <span>Importar</span>
                </a>
                <a routerLink="/health" routerLinkActive="is-active" class="mini-page-link" (click)="closeOnMobile()">
                  <atr-icon name="check" size="small" />
                  <span>Salud del conocimiento</span>
                </a>
              </div>
          </nav>
        }

        <div class="sidebar-footer">
          <a routerLink="/settings/sync" routerLinkActive="is-active" class="footer-link" (click)="closeOnMobile()">
            <atr-icon name="rotate-ccw" size="small" />
            <span>Sincronización</span>
            @if (sync.pendingCount() > 0) {
              <span class="nav-badge">{{ sync.pendingCount() }}</span>
            }
          </a>
          <a routerLink="/settings/storage" routerLinkActive="is-active" class="footer-link" (click)="closeOnMobile()">
            <atr-icon name="database" size="small" />
            <span>Almacenamiento</span>
          </a>
          <a routerLink="/settings" routerLinkActive="is-active" [routerLinkActiveOptions]="{ exact: true }" class="footer-link" (click)="closeOnMobile()">
            <atr-icon name="settings" size="small" />
            <span>Configuración</span>
          </a>
        </div>
      </aside>

      <div class="main-column">
        <header class="topbar">
          <div class="topbar-left">
            @if (!sidebarOpen() || isMobile()) {
              <button
                atrIconButton
                type="button"
                appearance="standard"
                size="small"
                aria-label="Abrir panel lateral"
                (click)="toggleSidebar()"
              >
                <atr-icon name="menu" size="small" />
              </button>
            }
            <span
              class="mode-dot"
              [class.is-remote]="sync.isOnline()"
              [class.has-pending]="sync.isOnline() && sync.pendingCount() > 0"
              [title]="sync.isOnline() ? (sync.pendingCount() > 0 ? sync.pendingCount() + ' cambio(s) guardados localmente pendientes de sincronizar' : 'En línea · Bóveda local-first sincronizada') : 'Sin conexión · Los cambios se guardan localmente en este dispositivo'"
            >
              <span class="dot"></span>
              <span class="mode-text">
                @if (!sync.isOnline()) {
                  Sin conexión
                } @else if (sync.pendingCount() > 0) {
                  {{ sync.pendingCount() }} pendiente(s)
                } @else {
                  En línea
                }
              </span>
            </span>

            @if (updater.status() === 'ready') {
              <button atrButton type="button" size="small" appearance="outlined" (click)="updater.applyUpdateNow()">
                Actualizar
              </button>
            }
          </div>

          <div class="topbar-right">
            <button
              atrButton
              type="button"
              size="small"
              appearance="text"
              class="topbar-action-btn"
              title="Paleta de comandos (Ctrl+Shift+P)"
              aria-label="Paleta de comandos"
              (click)="openCommandPalette()"
            >
              <atr-icon name="command" size="small" />
              <span class="topbar-btn-label">Comandos</span>
            </button>

            <button
              atrButton
              type="button"
              size="small"
              appearance="text"
              class="topbar-action-btn"
              title="Búsqueda rápida (Ctrl+K)"
              aria-label="Búsqueda rápida"
              (click)="openQuickSearch()"
            >
              <atr-icon name="search" size="small" />
              <span class="topbar-btn-label">Buscar</span>
            </button>

            <button
              atrButton
              type="button"
              size="small"
              appearance="outlined"
              class="sync-btn"
              [loading]="sync.state() === 'syncing'"
              title="Sincronizar con la nube"
              (click)="triggerOneClickSync()"
            >
              <atr-icon name="rotate-ccw" size="small" />
              <span class="sync-label">Sincronizar</span>@if (sync.pendingCount() > 0) { <span class="sync-count">({{ sync.pendingCount() }})</span> }
            </button>

            <button
              atrIconButton
              type="button"
              appearance="standard"
              size="small"
              [title]="theme.effectiveTheme() === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'"
              aria-label="Cambiar tema"
              (click)="theme.toggleTheme()"
            >
              <atr-icon [name]="theme.effectiveTheme() === 'dark' ? 'sun' : 'moon'" size="small" />
            </button>

            <span class="user-badge" [title]="auth.user()?.email || ''">
              {{ auth.user()?.displayName }}
            </span>

            <button
              atrIconButton
              type="button"
              appearance="standard"
              size="small"
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
              (click)="auth.logout()"
            >
              <atr-icon name="logout" size="small" />
            </button>
          </div>
        </header>

        <trz-workspace-tabs-bar [isMobile]="isMobile()" />

        <div
          class="workspace-stage"
          [class.is-split]="!isMobile() && tabs.splitEnabled()"
          [style.--trz-split-left]="tabs.splitRatio() + '%'"
        >
          <main class="content-area">
            <router-outlet />
          </main>

          @if (!isMobile() && tabs.splitEnabled()) {
            <div
              class="split-resizer"
              role="separator"
              aria-orientation="vertical"
              aria-label="Redimensionar paneles (flechas izquierda/derecha)"
              tabindex="0"
              (pointerdown)="startSplitResize($event)"
              (keydown)="onSplitResizerKeydown($event)"
            ></div>
            <trz-split-pane-preview />
          }
        </div>

        <footer class="app-footer">
          <span>
            © {{ currentYear }} Trazena · Desarrollado por
            <a href="https://osmanjimenez.dev" target="_blank" rel="noopener noreferrer">
              Osman Jimenez
            </a>
          </span>
        </footer>
      </div>
    </div>
  `,
  styles: `
    .shell {
      display: grid;
      grid-template-columns: 260px 1fr;
      height: 100dvh;
      overflow: hidden;
      background: var(--trz-bg);
      transition: grid-template-columns 180ms ease;
    }

    @media (prefers-reduced-motion: reduce) {
      .shell,
      .sidebar {
        transition: none !important;
      }
    }

    .shell.sidebar-closed:not(.is-mobile) {
      grid-template-columns: 0 1fr;
      .sidebar {
        transform: translateX(-100%);
        border-right-color: transparent;
      }
    }

    .sidebar-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.36);
      backdrop-filter: blur(2px);
      z-index: 35;
    }

    .sidebar {
      display: flex;
      flex-direction: column;
      height: 100dvh;
      background: var(--trz-bg-sidebar);
      border-right: 1px solid var(--trz-border);
      overflow: hidden;
      transition: transform 180ms ease;
      z-index: 40;
    }

    .sidebar-header {
      height: var(--trz-topbar-height);
      padding: 0 0.75rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-shrink: 0;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 0.55rem;
      text-decoration: none;
      color: var(--trz-text);
      font-weight: 700;
      font-size: 0.95rem;
      letter-spacing: -0.02em;
    }

    .brand-mark {
      width: 24px;
      height: 24px;
      border-radius: 6px;
      background: var(--trz-text);
      color: var(--trz-bg);
      display: grid;
      place-items: center;
      font-size: 0.8rem;
    }

    .org-switcher {
      padding: 0.25rem 0.75rem 0.5rem;
    }

    .switcher-row {
      display: flex;
      align-items: center;
      gap: 0.3rem;
    }

    .org-select {
      flex: 1;
      min-width: 0;
      height: 34px;
      font-weight: 600;
    }

    .search-box {
      margin: 0 0.75rem 0.5rem;
      padding: 0 0.6rem;
      height: 32px;
      display: flex;
      align-items: center;
      gap: 0.45rem;
      border: 1px solid var(--trz-border);
      border-radius: var(--trz-radius-sm);
      background: var(--trz-bg);
      color: var(--trz-text-subtle);

      input {
        flex: 1;
        min-width: 0;
        border: 0;
        outline: none;
        background: transparent;
        color: var(--trz-text);
        font: inherit;
        font-size: 0.83rem;
      }
    }

    .kbd-btn {
      appearance: none;
      border: 1px solid var(--trz-border);
      border-radius: 4px;
      background: var(--trz-bg-subtle);
      color: var(--trz-text-subtle);
      font-family: var(--trz-font-mono);
      font-size: 0.66rem;
      padding: 0.1rem 0.35rem;
      cursor: pointer;
      flex-shrink: 0;

      &:hover {
        color: var(--trz-text);
        border-color: var(--trz-border-strong);
      }
    }

    .primary-nav {
      display: flex;
      flex-direction: column;
      gap: 0.1rem;
      padding: 0 0.55rem 0.45rem;
      border-bottom: 1px solid var(--trz-border);
      margin-bottom: 0.25rem;
    }

    .nav-row-link {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.36rem 0.55rem;
      border-radius: var(--trz-radius-sm);
      color: var(--trz-text-muted);
      text-decoration: none;
      font-size: 0.83rem;
      font-weight: 500;
      transition: background 120ms ease, color 120ms ease;

      .mini-badge {
        margin-left: auto;
      }

      &:hover {
        background: var(--trz-bg-hover);
        color: var(--trz-text);
      }

      &.is-active {
        background: var(--trz-accent-soft);
        color: var(--trz-accent);
        font-weight: 600;
      }
    }

    .tools-header {
      margin-top: 0.45rem;
      padding-top: 0.5rem;
      border-top: 1px solid var(--trz-border);
    }

    .mini-list {
      display: flex;
      flex-direction: column;
      gap: 0.1rem;
      margin-bottom: 0.55rem;
    }

    .mini-page-link {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      padding: 0.24rem 0.45rem;
      border-radius: var(--trz-radius-sm);
      text-decoration: none;
      color: var(--trz-text-muted);
      font-size: 0.8rem;

      span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      &:hover {
        background: var(--trz-bg-hover);
        color: var(--trz-text);
      }

      &.is-active {
        background: var(--trz-accent-soft);
        color: var(--trz-accent);
        font-weight: 600;
      }
    }

    .sidebar-scroll,
    .search-results {
      flex: 1;
      overflow-y: auto;
      padding: 0.25rem 0.55rem 1rem;
    }

    .section-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0.4rem 0.35rem 0.25rem;
    }

    .section-actions {
      display: inline-flex;
      align-items: center;
      gap: 0.1rem;
    }

    .section-link,
    .section-label {
      font-size: 0.7rem;
      font-weight: 600;
      color: var(--trz-text-subtle);
      text-transform: uppercase;
      letter-spacing: 0.05em;
      text-decoration: none;
    }

    .mini-action {
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--trz-text-subtle);
      width: 22px;
      height: 22px;
      border-radius: 4px;
      display: grid;
      place-items: center;
      cursor: pointer;

      &:hover {
        background: var(--trz-bg-hover);
        color: var(--trz-text);
      }

      &.is-active {
        background: var(--trz-accent-soft);
        color: var(--trz-accent);
        font-weight: 600;
      }
    }

    .ws-block {
      margin-bottom: 0.55rem;
    }

    .ws-row {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.15rem;
      padding: 0.15rem 0.2rem;
      border-radius: var(--trz-radius-sm);
      cursor: grab;
      user-select: none;
      transition: background 110ms ease, box-shadow 110ms ease, opacity 120ms ease;

      &:active {
        cursor: grabbing;
      }

      &:hover {
        background: var(--trz-bg-hover);
      }

      &.is-dragging {
        opacity: 0.42;
      }

      &.drop-inside {
        background: var(--trz-accent-soft);
        box-shadow: inset 0 0 0 1.5px var(--trz-accent);
      }

      &.drop-before::before,
      &.drop-after::after {
        content: '';
        position: absolute;
        left: 6px;
        right: 6px;
        height: 2px;
        background: var(--trz-accent);
        border-radius: 2px;
        pointer-events: none;
        z-index: 4;
      }

      &.drop-before::before {
        top: -1px;
      }

      &.drop-after::after {
        bottom: -1px;
      }
    }

    .ws-toggle {
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--trz-text-muted);
      width: 22px;
      height: 22px;
      border-radius: 4px;
      display: grid;
      place-items: center;
      cursor: pointer;
      flex-shrink: 0;

      &:hover {
        background: var(--trz-border);
        color: var(--trz-text);
      }
    }

    .ws-count {
      font-size: 0.68rem;
      font-weight: 600;
      color: var(--trz-text-subtle);
      background: var(--trz-bg-subtle);
      border: 1px solid var(--trz-border);
      border-radius: 999px;
      padding: 0 0.36rem;
      line-height: 1.45;
      flex-shrink: 0;
    }

    .ws-link {
      flex: 1;
      min-width: 0;
      display: flex;
      align-items: center;
      gap: 0.45rem;
      text-decoration: none;
      color: var(--trz-text);
      font-size: 0.855rem;
      font-weight: 600;
      padding: 0.22rem 0.2rem;
      border-radius: var(--trz-radius-sm);

      &.is-active {
        background: var(--trz-accent-soft);
        color: var(--trz-accent);
      }
    }

    .ws-name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .search-item {
      display: flex;
      flex-direction: column;
      padding: 0.45rem 0.55rem;
      border-radius: var(--trz-radius-sm);
      text-decoration: none;
      color: var(--trz-text);

      &:hover {
        background: var(--trz-bg-hover);
      }
    }

    .search-item-title { font-size: 0.85rem; font-weight: 500; }
    .search-item-path { font-size: 0.72rem; color: var(--trz-text-subtle); font-family: var(--trz-font-mono); }

    .empty-hint {
      font-size: 0.8rem;
      color: var(--trz-text-subtle);
      padding: 0.45rem 0.35rem;
      margin: 0;
    }

    .empty-org {
      padding: 0.65rem 0.35rem;
      display: flex;
      flex-direction: column;
      gap: 0.55rem;
    }

    .sidebar-footer {
      border-top: 1px solid var(--trz-border);
      padding: 0.5rem 0.55rem;
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
    }

    .footer-link {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.42rem 0.55rem;
      border-radius: var(--trz-radius-sm);
      color: var(--trz-text-muted);
      text-decoration: none;
      font-size: 0.84rem;

      .nav-badge {
        margin-left: auto;
        font-size: 0.7rem;
        font-weight: 600;
        padding: 0.08rem 0.42rem;
        border-radius: 999px;
        background: var(--trz-accent-soft);
        color: var(--trz-accent);
      }

      &:hover {
        background: var(--trz-bg-hover);
        color: var(--trz-text);
      }

      &.is-active {
        background: var(--trz-bg-hover);
        color: var(--trz-text);
        font-weight: 600;
      }
    }

    .main-column {
      display: flex;
      flex-direction: column;
      min-width: 0;
      height: 100dvh;
      overflow: hidden;
      background: var(--trz-bg);
    }

    /* Level 1 Ribbon: Global application chrome */
    .topbar {
      height: var(--trz-topbar-height);
      padding: 0 1rem;
      padding-top: env(safe-area-inset-top, 0px);
      border-bottom: 1px solid var(--trz-border);
      background: var(--trz-bg-elevated);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      flex-shrink: 0;
      z-index: 15;
    }

    .topbar-left,
    .topbar-right {
      display: flex;
      align-items: center;
      gap: 0.35rem;
      min-width: 0;
    }

    .mode-dot {
      display: inline-flex;
      align-items: center;
      gap: 0.38rem;
      font-size: 0.75rem;
      color: var(--trz-text-subtle);
      font-weight: 500;
      white-space: nowrap;

      .dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: var(--trz-text-subtle);
        flex-shrink: 0;
      }

      &.is-remote .dot {
        background: var(--trz-success);
      }

      &.has-pending .dot {
        background: var(--trz-warning);
      }
    }

    .sync-count {
      font-variant-numeric: tabular-nums;
    }

    .user-badge {
      font-size: 0.82rem;
      color: var(--trz-text-muted);
      max-width: 140px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .mini-badge {
      font-size: 0.66rem;
      font-weight: 700;
      padding: 0.02rem 0.34rem;
      border-radius: 999px;
      background: var(--trz-danger);
      color: #fff;
    }

    .workspace-stage {
      flex: 1;
      min-height: 0;
      display: flex;
      overflow: hidden;

      &.is-split {
        display: grid;
        grid-template-columns: var(--trz-split-left, 50%) 6px minmax(0, 1fr);
      }
    }

    .split-resizer {
      background: var(--trz-border);
      cursor: col-resize;
      transition: background 120ms ease;

      &:hover,
      &:focus-visible {
        background: var(--trz-accent);
      }
    }

    .content-area {
      flex: 1;
      min-width: 0;
      overflow-y: auto;
      overflow-x: hidden;
      padding: clamp(0.75rem, 2vw, 1.35rem) clamp(0.85rem, 3vw, 2.25rem) calc(2.5rem + env(safe-area-inset-bottom, 0px));
    }

    .shell.is-mobile {
      grid-template-columns: 1fr;

      .sidebar {
        position: fixed;
        inset: 0 auto 0 0;
        width: min(296px, 84vw);
        box-shadow: var(--trz-shadow-md);
      }

      &.sidebar-closed .sidebar {
        transform: translateX(-105%);
        box-shadow: none;
      }

      .topbar {
        padding: 0 0.65rem;
      }

      .user-badge {
        display: none;
      }
    }

    @media (max-width: 640px) {
      .mode-text,
      .topbar-btn-label {
        display: none;
      }

      .topbar-action-btn {
        min-width: 32px !important;
        padding: 0.3rem 0.42rem !important;
      }

      .sync-label {
        display: none;
      }

      .sync-btn {
        min-width: 32px !important;
        padding: 0.3rem 0.48rem !important;
      }
    }

    .app-footer {
      flex-shrink: 0;
      border-top: 1px solid var(--trz-border);
      background: var(--trz-bg-sidebar);
      padding: 0.38rem 1rem;
      text-align: center;
      font-size: 0.74rem;
      color: var(--trz-text-subtle);

      a {
        color: var(--trz-text-muted);
        font-weight: 600;
        text-decoration: none;

        &:hover {
          color: var(--trz-accent);
          text-decoration: underline;
        }
      }
    }
  `,
})
export class AppShellComponent implements OnInit {
  protected readonly store = inject(KnowledgeStore);
  protected readonly meta = inject(KnowledgeMetaService);
  protected readonly currentYear = new Date().getFullYear();
  protected readonly tabs = inject(WorkspaceTabsService);
  protected readonly reminders = inject(RemindersService);
  private readonly daily = inject(DailyNotesService);
  private readonly shortcuts = inject(ShortcutsService);
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  protected readonly sync = inject(TrazenaSyncService);
  protected readonly updater = inject(TrazenaUpdateService);
  protected readonly treeState = inject(SidebarTreeService);
  private readonly router = inject(Router);
  private readonly snackbar = inject(AtralumeSnackbar);
  private readonly dialogs = inject(TrazenaDialogsService);
  private readonly dialog = inject(AtralumeDialog);
  private readonly destroyRef = inject(DestroyRef);
  private quickSearchOpen = false;
  private commandPaletteOpen = false;

  protected readonly isMobile = signal(
    typeof window !== 'undefined' ? window.innerWidth <= 900 : false,
  );
  protected readonly sidebarOpen = signal(this.readInitialSidebarOpen());
  protected readonly selectedOrgId = signal<string>('');
  protected readonly searchQuery = signal('');
  protected readonly searchResults = signal<SearchResultItem[]>([]);

  protected readonly activeOrg = computed(() => {
    const orgs = this.store.activeOrganizations();
    const id = this.selectedOrgId();
    return orgs.find((o) => o.id === id) ?? orgs[0] ?? null;
  });

  protected readonly activeWorkspaces = computed(() => {
    const org = this.activeOrg();
    return org ? this.store.getWorkspacesForOrg(org.id) : [];
  });

  protected readonly hasAnyExpandedTree = computed(() => {
    const workspaces = this.activeWorkspaces();
    const collapsedWs = this.treeState.collapsedWorkspaces();
    return workspaces.some((w) => !collapsedWs.has(w.id));
  });

  protected readonly favoritePages = computed(() => {
    const pages = this.store.pages();
    return this.meta
      .favorites()
      .map((f) => pages.find((p) => p.id === f.pageId && p.status !== 'deleted'))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
      .slice(0, 6)
      .map((p) => ({ id: p.id, title: p.title, path: this.store.getCanonicalPath(p.id) }));
  });

  protected readonly recentPages = computed(() => {
    const pages = this.store.pages();
    return this.meta
      .recents()
      .map((r) => pages.find((p) => p.id === r.pageId && p.status !== 'deleted'))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
      .slice(0, 5)
      .map((p) => ({ id: p.id, title: p.title, path: this.store.getCanonicalPath(p.id) }));
  });

  constructor() {
    if (typeof window !== 'undefined') {
      const mql = window.matchMedia('(max-width: 900px)');
      const onChange = (e: MediaQueryListEvent) => {
        this.isMobile.set(e.matches);
        this.sidebarOpen.set(e.matches ? false : this.readDesktopSidebarPref());
      };
      mql.addEventListener('change', onChange);

      const onKeydown = (ev: KeyboardEvent) => {
        const matched = this.shortcuts.matchCommand(ev);
        if (!matched) return;
        ev.preventDefault();
        void this.dispatchShortcut(matched);
      };
      window.addEventListener('keydown', onKeydown);

      this.destroyRef.onDestroy(() => {
        mql.removeEventListener('change', onChange);
        window.removeEventListener('keydown', onKeydown);
      });
    }

    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((e) => this.syncSelectedOrgFromUrl(e.urlAfterRedirects));

    // Keep selectedOrgId aligned with activeOrganizations after sync/reconciliation
    effect(() => {
      const orgs = this.store.activeOrganizations();
      const current = this.selectedOrgId();
      if (orgs.length > 0 && (!current || !orgs.some((o) => o.id === current))) {
        this.selectedOrgId.set(orgs[0].id);
      }
    });
  }

  async ngOnInit(): Promise<void> {
    await Promise.all([
      this.store.initialize(),
      this.meta.initialize(),
      this.tabs.initialize(),
      this.shortcuts.initialize(),
      this.daily.initialize(),
      this.reminders.initialize(),
    ]);
    this.tabs.pruneDeletedPages(
      new Set(this.store.pages().filter((p) => p.status !== 'deleted').map((p) => p.id)),
    );
    this.syncSelectedOrgFromUrl(this.router.url);
    if (!this.selectedOrgId()) {
      const first = this.store.activeOrganizations()[0];
      if (first) this.selectedOrgId.set(first.id);
    }
  }

  private async dispatchShortcut(cmd: string): Promise<void> {
    if (cmd === 'open_command_palette') this.openCommandPalette();
    else if (cmd === 'open_quick_search') this.openQuickSearch();
    else if (cmd === 'toggle_sidebar') this.toggleSidebar();
    else if (cmd === 'split_right') this.tabs.splitRight();
    else if (cmd === 'close_split') this.tabs.closeSplit();
    else if (cmd === 'open_explorer') await this.router.navigateByUrl('/explore');
    else if (cmd === 'open_health') await this.router.navigateByUrl('/health');
    else if (cmd === 'open_import') await this.router.navigateByUrl('/import');
    else if (cmd === 'open_settings') await this.router.navigateByUrl('/settings');
    else if (cmd === 'sync_now') await this.triggerOneClickSync();
    else if (cmd === 'open_daily_note') {
      const page = await this.daily.openOrCreateForDate();
      if (page) await this.router.navigateByUrl(this.store.getCanonicalPath(page.id));
    } else if (cmd === 'new_page') {
      const org = this.activeOrg();
      const ws = org ? this.store.getWorkspacesForOrg(org.id)[0] : null;
      if (org && ws) await this.quickCreatePage(org.id, ws.id, null);
    }
  }

  protected openCommandPalette(): void {
    if (this.commandPaletteOpen) return;
    this.commandPaletteOpen = true;
    const ref = this.dialog.open(CommandPaletteDialogComponent, {
      size: 'm',
      closable: false,
    });
    ref.afterClosed.subscribe({
      complete: () => {
        this.commandPaletteOpen = false;
      },
      error: () => {
        this.commandPaletteOpen = false;
      },
    });
  }

  protected startSplitResize(event: PointerEvent): void {
    event.preventDefault();
    const stage = (event.target as HTMLElement).parentElement;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const onMove = (e: PointerEvent) => {
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      this.tabs.setSplitRatio(pct);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  protected onSplitResizerKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.tabs.setSplitRatio(this.tabs.splitRatio() - 5);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.tabs.setSplitRatio(this.tabs.splitRatio() + 5);
    } else if (event.key === 'Home') {
      event.preventDefault();
      this.tabs.resetSplitRatio();
    }
  }

  protected openQuickSearch(): void {
    if (this.quickSearchOpen) return;
    this.quickSearchOpen = true;
    const ref = this.dialog.open(QuickSearchDialogComponent, {
      size: 'm',
      closable: false,
    });
    ref.afterClosed.subscribe({
      complete: () => {
        this.quickSearchOpen = false;
      },
      error: () => {
        this.quickSearchOpen = false;
      },
    });
  }

  private syncSelectedOrgFromUrl(url: string): void {
    const match = url.match(/^\/o\/([^/?#]+)/);
    if (!match) return;
    const orgSlug = decodeURIComponent(match[1]);
    const found = this.store.activeOrganizations().find((o) => o.slug === orgSlug);
    if (found && found.id !== this.selectedOrgId()) {
      this.selectedOrgId.set(found.id);
    }
  }

  protected selectOrg(orgId: string): void {
    this.selectedOrgId.set(orgId);
    const org = this.store.activeOrganizations().find((o) => o.id === orgId);
    if (org) {
      this.closeOnMobile();
      void this.router.navigate(['/o', org.slug]);
    }
  }

  protected async onSearch(value: string): Promise<void> {
    this.searchQuery.set(value);
    if (value.trim().length < 2) {
      this.searchResults.set([]);
      return;
    }
    const results = await this.store.searchPages(value);
    this.searchResults.set(results);
  }

  protected async quickCreateOrg(): Promise<void> {
    const name = await this.dialogs.prompt({
      title: 'Nueva organización',
      label: 'Nombre de la organización',
      placeholder: 'Ej. Trabajo, Proyectos personales…',
      confirmText: 'Crear',
    });
    if (!name) return;
    const org = await this.store.createOrganization({ name });
    this.selectedOrgId.set(org.id);
    this.snackbar.open({ message: `Organización "${org.name}" creada.`, tone: 'success' });
    this.closeOnMobile();
    await this.router.navigate(['/o', org.slug]);
  }

  protected async quickCreateWorkspace(orgId: string): Promise<void> {
    const name = await this.dialogs.prompt({
      title: 'Nuevo espacio',
      label: 'Nombre del espacio',
      placeholder: 'Ej. Guía de uso, Notas, Finanzas…',
      confirmText: 'Crear',
    });
    if (!name) return;
    const ws = await this.store.createWorkspace({
      organizationId: orgId,
      name,
    });
    this.selectedOrgId.set(orgId);
    const org = this.store.activeOrganizations().find((o) => o.id === orgId);
    this.snackbar.open({ message: `Espacio "${ws.name}" creado.`, tone: 'success' });
    this.closeOnMobile();
    if (org) {
      await this.router.navigate(['/o', org.slug, ws.slug]);
    }
  }

  protected async quickCreatePage(
    orgId: string,
    wsId: string,
    parentId: string | null,
  ): Promise<void> {
    const title = await this.dialogs.prompt({
      title: parentId ? 'Nueva subpágina' : 'Nueva página',
      label: 'Título de la página',
      placeholder: 'Ej. Arquitectura, Despliegues…',
      confirmText: 'Crear',
    });
    if (!title) return;
    const page = await this.store.createPage({
      organizationId: orgId,
      workspaceId: wsId,
      parentId,
      title,
    });
    this.treeState.expandWorkspace(wsId);
    if (parentId) this.treeState.expandPage(parentId);
    const path = this.store.getCanonicalPath(page.id);
    this.snackbar.open({ message: `Página "${page.title}" creada.`, tone: 'success' });
    this.closeOnMobile();
    await this.router.navigateByUrl(path);
  }

  protected toggleCollapseAllLevels(): void {
    const workspaces = this.activeWorkspaces();
    if (this.hasAnyExpandedTree()) {
      const wsIds = workspaces.map((w) => w.id);
      const wsIdSet = new Set(wsIds);
      const parentIds = new Set<string>();
      for (const p of this.store.pages()) {
        if (p.status !== 'deleted' && p.parentId && wsIdSet.has(p.workspaceId)) {
          parentIds.add(p.parentId);
        }
      }
      this.treeState.collapseAll(wsIds, [...parentIds]);
    } else {
      this.treeState.expandAll();
    }
  }

  protected isWorkspaceDropTarget(
    workspaceId: string,
    placement: 'before' | 'inside' | 'after',
  ): boolean {
    const t = this.treeState.dropTarget();
    return t?.kind === 'workspace' && t.workspaceId === workspaceId && t.placement === placement;
  }

  protected onWorkspaceDragStart(event: DragEvent, workspaceId: string, wsName: string): void {
    event.stopPropagation();
    this.treeState.startWorkspaceDrag(workspaceId);
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('application/x-trazena-workspace', workspaceId);
      event.dataTransfer.setData('text/plain', wsName);
    }
  }

  protected onWorkspaceDragOver(event: DragEvent, workspaceId: string): void {
    const draggedPageId = this.treeState.draggingPageId();
    const draggedWsId = this.treeState.draggingWorkspaceId();

    if (draggedPageId) {
      event.preventDefault();
      event.stopPropagation();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
      this.treeState.setDropTarget({
        kind: 'workspace',
        workspaceId,
        placement: 'inside',
      });
      return;
    }

    if (draggedWsId && draggedWsId !== workspaceId) {
      const el = event.currentTarget as HTMLElement | null;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const relY = rect.height > 0 ? (event.clientY - rect.top) / rect.height : 0.5;
      const placement: 'before' | 'after' = relY < 0.5 ? 'before' : 'after';
      event.preventDefault();
      event.stopPropagation();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
      this.treeState.setDropTarget({
        kind: 'workspace',
        workspaceId,
        placement,
      });
    }
  }

  protected onWorkspaceDragLeave(event: DragEvent, workspaceId: string): void {
    const el = event.currentTarget as HTMLElement | null;
    const related = event.relatedTarget as Node | null;
    if (el && related && el.contains(related)) return;
    const current = this.treeState.dropTarget();
    if (current?.kind === 'workspace' && current.workspaceId === workspaceId) {
      this.treeState.setDropTarget(null);
    }
  }

  protected async onWorkspaceDrop(event: DragEvent, targetWorkspaceId: string): Promise<void> {
    event.preventDefault();
    event.stopPropagation();

    const draggedPageId =
      this.treeState.draggingPageId() ??
      event.dataTransfer?.getData('application/x-trazena-page');
    const draggedWsId =
      this.treeState.draggingWorkspaceId() ??
      event.dataTransfer?.getData('application/x-trazena-workspace');
    const target = this.treeState.dropTarget();
    this.treeState.clearDrag();

    if (draggedPageId) {
      await this.handleMovePage(draggedPageId, {
        workspaceId: targetWorkspaceId,
        parentId: null,
        placement: 'inside',
      });
      this.treeState.expandWorkspace(targetWorkspaceId);
      return;
    }

    if (draggedWsId && draggedWsId !== targetWorkspaceId) {
      const placement: 'before' | 'after' =
        target?.kind === 'workspace' &&
        target.workspaceId === targetWorkspaceId &&
        target.placement === 'before'
          ? 'before'
          : 'after';
      await this.store.reorderWorkspace(draggedWsId, targetWorkspaceId, placement);
    }
  }

  protected async onPageDropped(ev: PageDropEvent): Promise<void> {
    await this.handleMovePage(ev.draggedPageId, {
      workspaceId: ev.targetWorkspaceId,
      parentId: ev.targetParentId,
      placement: ev.placement,
      referencePageId: ev.targetPageId,
    });
  }

  private async handleMovePage(
    pageId: string,
    target: {
      workspaceId: string;
      parentId: string | null;
      placement: 'before' | 'after' | 'inside';
      referencePageId?: string;
    },
  ): Promise<void> {
    const oldPath = this.store.getCanonicalPath(pageId);
    const currentUrl = this.router.url.split('?')[0].split('#')[0];
    try {
      const moved = await this.store.reorderPage(pageId, target);
      if (!moved) return;
      const nextPath = this.store.getCanonicalPath(moved.id);
      if (oldPath && nextPath && oldPath !== nextPath && currentUrl === oldPath) {
        await this.router.navigateByUrl(nextPath, { replaceUrl: true });
      }
    } catch (err) {
      this.snackbar.open({
        message: err instanceof Error ? err.message : 'No se pudo mover la página.',
        tone: 'error',
      });
    }
  }

  protected async triggerOneClickSync(): Promise<void> {
    const res = await this.sync.syncNow();
    if (!res) {
      const msg = this.sync.lastError();
      if (msg) this.snackbar.open({ message: msg, tone: 'info' });
      return;
    }
    if (res.status === 'completed') {
      this.snackbar.open({
        message: `Sincronizado: ${res.uploaded.length} subidos, ${res.downloaded.length} descargados.`,
        tone: 'success',
      });
    } else if (res.status === 'partial_conflict') {
      this.snackbar.open({
        message: `Hay ${res.conflictsCount} conflicto(s). Revísalos en Sincronización.`,
        tone: 'warning',
      });
    } else {
      this.snackbar.open({
        message: res.errorMessage ?? 'Error al sincronizar.',
        tone: 'error',
      });
    }
  }

  protected toggleSidebar(open?: boolean): void {
    const next = open ?? !this.sidebarOpen();
    this.sidebarOpen.set(next);
    if (!this.isMobile()) {
      try {
        localStorage.setItem('trazena_sidebar_open', next ? '1' : '0');
      } catch {
        // Ignore storage restrictions
      }
    }
  }

  private readInitialSidebarOpen(): boolean {
    if (this.isMobile()) return false;
    return this.readDesktopSidebarPref();
  }

  private readDesktopSidebarPref(): boolean {
    try {
      const saved = localStorage.getItem('trazena_sidebar_open');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  }

  protected closeOnMobile(): void {
    if (this.isMobile()) {
      this.sidebarOpen.set(false);
    }
  }
}
