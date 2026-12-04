import { Injectable, signal } from '@angular/core';

export type DropPlacement = 'before' | 'inside' | 'after';

export interface PageDropTarget {
  kind: 'page';
  pageId: string;
  workspaceId: string;
  parentId: string | null;
  placement: DropPlacement;
}

export interface WorkspaceDropTarget {
  kind: 'workspace';
  workspaceId: string;
  placement: 'before' | 'inside' | 'after';
}

export type SidebarDropTarget = PageDropTarget | WorkspaceDropTarget;

const COLLAPSED_PAGES_KEY = 'trazena_sidebar_collapsed_pages_v1';
const COLLAPSED_WORKSPACES_KEY = 'trazena_sidebar_collapsed_ws_v1';

/**
 * Coordinates sidebar tree collapse/expand persistence (workspaces & recursive page sublevels)
 * and HTML5 drag-and-drop state across nested PageTreeComponent instances and AppShellComponent.
 */
@Injectable({ providedIn: 'root' })
export class SidebarTreeService {
  private readonly _collapsedPages = signal<ReadonlySet<string>>(
    this.readStoredSet(COLLAPSED_PAGES_KEY),
  );
  private readonly _collapsedWorkspaces = signal<ReadonlySet<string>>(
    this.readStoredSet(COLLAPSED_WORKSPACES_KEY),
  );

  private readonly _draggingPageId = signal<string | null>(null);
  private readonly _draggingWorkspaceId = signal<string | null>(null);
  private readonly _dropTarget = signal<SidebarDropTarget | null>(null);

  readonly collapsedPages = this._collapsedPages.asReadonly();
  readonly collapsedWorkspaces = this._collapsedWorkspaces.asReadonly();
  readonly draggingPageId = this._draggingPageId.asReadonly();
  readonly draggingWorkspaceId = this._draggingWorkspaceId.asReadonly();
  readonly dropTarget = this._dropTarget.asReadonly();

  isPageExpanded(pageId: string): boolean {
    return !this._collapsedPages().has(pageId);
  }

  isWorkspaceExpanded(workspaceId: string): boolean {
    return !this._collapsedWorkspaces().has(workspaceId);
  }

  togglePage(pageId: string): void {
    this._collapsedPages.update((prev) => {
      const next = new Set(prev);
      if (next.has(pageId)) next.delete(pageId);
      else next.add(pageId);
      this.writeStoredSet(COLLAPSED_PAGES_KEY, next);
      return next;
    });
  }

  expandPage(pageId: string): void {
    if (this.isPageExpanded(pageId)) return;
    this._collapsedPages.update((prev) => {
      const next = new Set(prev);
      next.delete(pageId);
      this.writeStoredSet(COLLAPSED_PAGES_KEY, next);
      return next;
    });
  }

  toggleWorkspace(workspaceId: string): void {
    this._collapsedWorkspaces.update((prev) => {
      const next = new Set(prev);
      if (next.has(workspaceId)) next.delete(workspaceId);
      else next.add(workspaceId);
      this.writeStoredSet(COLLAPSED_WORKSPACES_KEY, next);
      return next;
    });
  }

  expandWorkspace(workspaceId: string): void {
    if (this.isWorkspaceExpanded(workspaceId)) return;
    this._collapsedWorkspaces.update((prev) => {
      const next = new Set(prev);
      next.delete(workspaceId);
      this.writeStoredSet(COLLAPSED_WORKSPACES_KEY, next);
      return next;
    });
  }

  collapseAll(workspaceIds: readonly string[], parentPageIds: readonly string[]): void {
    const nextWs = new Set(workspaceIds);
    const nextPages = new Set(parentPageIds);
    this._collapsedWorkspaces.set(nextWs);
    this._collapsedPages.set(nextPages);
    this.writeStoredSet(COLLAPSED_WORKSPACES_KEY, nextWs);
    this.writeStoredSet(COLLAPSED_PAGES_KEY, nextPages);
  }

  expandAll(): void {
    const emptyWs = new Set<string>();
    const emptyPages = new Set<string>();
    this._collapsedWorkspaces.set(emptyWs);
    this._collapsedPages.set(emptyPages);
    this.writeStoredSet(COLLAPSED_WORKSPACES_KEY, emptyWs);
    this.writeStoredSet(COLLAPSED_PAGES_KEY, emptyPages);
  }

  startPageDrag(pageId: string): void {
    this._draggingWorkspaceId.set(null);
    this._draggingPageId.set(pageId);
  }

  startWorkspaceDrag(workspaceId: string): void {
    this._draggingPageId.set(null);
    this._draggingWorkspaceId.set(workspaceId);
  }

  setDropTarget(target: SidebarDropTarget | null): void {
    this._dropTarget.set(target);
  }

  clearDrag(): void {
    this._draggingPageId.set(null);
    this._draggingWorkspaceId.set(null);
    this._dropTarget.set(null);
  }

  private readStoredSet(key: string): ReadonlySet<string> {
    if (typeof localStorage === 'undefined') return new Set();
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return new Set();
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return new Set(parsed.filter((v): v is string => typeof v === 'string'));
      }
    } catch {
      // Ignore storage errors
    }
    return new Set();
  }

  private writeStoredSet(key: string, values: ReadonlySet<string>): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(key, JSON.stringify([...values]));
    } catch {
      // Ignore storage errors
    }
  }
}
