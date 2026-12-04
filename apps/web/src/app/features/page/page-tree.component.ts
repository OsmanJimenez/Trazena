import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  output,
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import type { PageTreeItem } from '@trazena/shared';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { KnowledgeStore } from '../../core/state/knowledge.store';
import { type DropPlacement, SidebarTreeService } from './sidebar-tree.service';

export interface PageDropEvent {
  draggedPageId: string;
  targetPageId: string;
  targetWorkspaceId: string;
  targetParentId: string | null;
  placement: DropPlacement;
}

@Component({
  selector: 'trz-page-tree',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, AtralumeIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="tree-list" [class.is-nested]="depth() > 0" [style.--depth]="depth()">
      @for (node of nodes(); track node.id) {
        <li class="tree-item">
          <div
            class="tree-row"
            [class.is-dragging]="treeState.draggingPageId() === node.id"
            [class.drop-before]="isDropTarget(node.id, 'before')"
            [class.drop-inside]="isDropTarget(node.id, 'inside')"
            [class.drop-after]="isDropTarget(node.id, 'after')"
            draggable="true"
            (dragstart)="onDragStart($event, node)"
            (dragover)="onDragOver($event, node)"
            (dragleave)="onDragLeave($event, node)"
            (drop)="onDrop($event, node)"
            (dragend)="onDragEnd()"
          >
            @if (node.children.length > 0) {
              <button
                type="button"
                class="tree-toggle"
                [attr.aria-expanded]="treeState.isPageExpanded(node.id)"
                [attr.aria-label]="treeState.isPageExpanded(node.id) ? 'Contraer subniveles' : 'Expandir subniveles'"
                (click)="treeState.togglePage(node.id); $event.stopPropagation()"
              >
                <atr-icon
                  [name]="treeState.isPageExpanded(node.id) ? 'chevron-down' : 'chevron-right'"
                  size="small"
                />
              </button>
            } @else {
              <span class="tree-spacer" aria-hidden="true"></span>
            }

            <a
              class="tree-link"
              [routerLink]="basePath() + '/' + node.slug"
              routerLinkActive="is-active"
              [routerLinkActiveOptions]="{ exact: true }"
              draggable="false"
              (click)="pageSelected.emit(node)"
            >
              <atr-icon [name]="node.icon || 'file-text'" size="small" />
              <span class="tree-title">{{ node.title }}</span>
              @if (node.children.length > 0 && !treeState.isPageExpanded(node.id)) {
                <span class="tree-count" title="Subpáginas ocultas">{{ node.children.length }}</span>
              }
            </a>

            <button
              type="button"
              class="tree-add"
              title="Nueva subpágina"
              aria-label="Nueva subpágina"
              (click)="createChild.emit(node); $event.stopPropagation()"
            >
              <atr-icon name="plus" size="small" />
            </button>
          </div>

          @if (node.children.length > 0 && treeState.isPageExpanded(node.id)) {
            <trz-page-tree
              [nodes]="node.children"
              [basePath]="basePath() + '/' + node.slug"
              [depth]="depth() + 1"
              (createChild)="createChild.emit($event)"
              (pageSelected)="pageSelected.emit($event)"
              (pageDropped)="pageDropped.emit($event)"
            />
          }
        </li>
      }
    </ul>
  `,
  styles: `
    .tree-list {
      list-style: none;
      margin: 0;
      padding: 0;
      position: relative;

      &.is-nested::before {
        content: '';
        position: absolute;
        top: 2px;
        bottom: 4px;
        left: calc((var(--depth, 1) - 1) * 14px + 10px);
        width: 1px;
        background: var(--trz-border);
        pointer-events: none;
      }
    }

    .tree-item {
      position: relative;
    }

    .tree-row {
      position: relative;
      display: flex;
      align-items: center;
      gap: 0.15rem;
      padding-left: calc(var(--depth, 0) * 14px);
      border-radius: var(--trz-radius-sm);
      min-height: 30px;
      cursor: grab;
      user-select: none;
      transition: background 110ms ease, box-shadow 110ms ease, opacity 120ms ease;

      &:active {
        cursor: grabbing;
      }

      &:hover {
        background: var(--trz-bg-hover);

        .tree-add {
          opacity: 1;
        }
      }

      &.is-dragging {
        opacity: 0.4;
      }

      &.drop-inside {
        background: var(--trz-accent-soft);
        box-shadow: inset 0 0 0 1.5px var(--trz-accent);
      }

      &.drop-before::before,
      &.drop-after::after {
        content: '';
        position: absolute;
        left: calc(var(--depth, 0) * 14px + 6px);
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

    .tree-toggle,
    .tree-add {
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

    .tree-add {
      opacity: 0;
      margin-right: 2px;
      transition: opacity 120ms ease;
    }

    .tree-spacer {
      width: 22px;
      flex-shrink: 0;
    }

    .tree-link {
      flex: 1;
      min-width: 0;
      display: flex;
      align-items: center;
      gap: 0.42rem;
      padding: 0.28rem 0.35rem;
      border-radius: var(--trz-radius-sm);
      color: var(--trz-text-muted);
      text-decoration: none;
      font-size: 0.855rem;

      &:hover {
        color: var(--trz-text);
      }

      &.is-active {
        color: var(--trz-accent);
        background: var(--trz-accent-soft);
        font-weight: 600;
      }
    }

    .tree-title {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .tree-count {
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
  `,
})
export class PageTreeComponent {
  protected readonly treeState = inject(SidebarTreeService);
  private readonly store = inject(KnowledgeStore);
  private readonly destroyRef = inject(DestroyRef);

  readonly nodes = input.required<readonly PageTreeItem[]>();
  readonly basePath = input.required<string>();
  readonly depth = input(0);

  readonly createChild = output<PageTreeItem>();
  readonly pageSelected = output<PageTreeItem>();
  readonly pageDropped = output<PageDropEvent>();

  private expandHoverTimer: ReturnType<typeof setTimeout> | null = null;
  private expandHoverPageId: string | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.clearHoverExpand());
  }

  protected isDropTarget(pageId: string, placement: DropPlacement): boolean {
    const t = this.treeState.dropTarget();
    return t?.kind === 'page' && t.pageId === pageId && t.placement === placement;
  }

  protected onDragStart(event: DragEvent, node: PageTreeItem): void {
    event.stopPropagation();
    this.treeState.startPageDrag(node.id);
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('application/x-trazena-page', node.id);
      event.dataTransfer.setData('text/plain', node.title);
    }
  }

  protected onDragOver(event: DragEvent, node: PageTreeItem): void {
    const draggedId = this.treeState.draggingPageId();
    if (!draggedId || draggedId === node.id) return;

    const el = event.currentTarget as HTMLElement | null;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const relY = rect.height > 0 ? (event.clientY - rect.top) / rect.height : 0.5;
    const placement: DropPlacement =
      relY < 0.26 ? 'before' : relY > 0.74 ? 'after' : 'inside';

    const proposedParentId = placement === 'inside' ? node.id : node.parentId;
    if (!this.store.canDropPage(draggedId, proposedParentId)) {
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'none';
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';

    this.treeState.setDropTarget({
      kind: 'page',
      pageId: node.id,
      workspaceId: node.workspaceId,
      parentId: node.parentId,
      placement,
    });

    // Auto-expand collapsed parent when hovering inside to drop into deeper sublevels
    if (placement === 'inside' && node.children.length > 0 && !this.treeState.isPageExpanded(node.id)) {
      if (this.expandHoverPageId !== node.id) {
        this.clearHoverExpand();
        this.expandHoverPageId = node.id;
        this.expandHoverTimer = setTimeout(() => {
          this.treeState.expandPage(node.id);
          this.clearHoverExpand();
        }, 520);
      }
    } else if (this.expandHoverPageId === node.id) {
      this.clearHoverExpand();
    }
  }

  protected onDragLeave(event: DragEvent, node: PageTreeItem): void {
    const el = event.currentTarget as HTMLElement | null;
    const related = event.relatedTarget as Node | null;
    if (el && related && el.contains(related)) return;

    if (this.expandHoverPageId === node.id) {
      this.clearHoverExpand();
    }
    const current = this.treeState.dropTarget();
    if (current?.kind === 'page' && current.pageId === node.id) {
      this.treeState.setDropTarget(null);
    }
  }

  protected onDrop(event: DragEvent, node: PageTreeItem): void {
    event.preventDefault();
    event.stopPropagation();
    this.clearHoverExpand();

    const draggedId =
      this.treeState.draggingPageId() ?? event.dataTransfer?.getData('application/x-trazena-page');
    const target = this.treeState.dropTarget();
    this.treeState.clearDrag();

    if (!draggedId || draggedId === node.id) return;

    const placement: DropPlacement =
      target?.kind === 'page' && target.pageId === node.id ? target.placement : 'inside';

    if (placement === 'inside') {
      this.treeState.expandPage(node.id);
    }

    this.pageDropped.emit({
      draggedPageId: draggedId,
      targetPageId: node.id,
      targetWorkspaceId: node.workspaceId,
      targetParentId: node.parentId,
      placement,
    });
  }

  protected onDragEnd(): void {
    this.clearHoverExpand();
    this.treeState.clearDrag();
  }

  private clearHoverExpand(): void {
    if (this.expandHoverTimer) {
      clearTimeout(this.expandHoverTimer);
      this.expandHoverTimer = null;
    }
    this.expandHoverPageId = null;
  }
}
