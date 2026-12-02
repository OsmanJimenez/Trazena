import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AtralumeDialogRef } from '@osmanjimenez/atralume/dialog';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import {
  SearchEngineService,
  type EnrichedSearchResult,
  type QuickSearchScope,
} from '../../core/search/search-engine.service';
import { KnowledgeStore } from '../../core/state/knowledge.store';

type ScopeMode = 'all' | 'org' | 'workspace';

@Component({
  selector: 'trz-quick-search-dialog',
  standalone: true,
  imports: [FormsModule, AtralumeIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="qs-box" (keydown)="onKeydown($event)">
      <div class="qs-input-row">
        <atr-icon name="search" size="small" />
        <input
          type="text"
          placeholder="Buscar papers, código, encabezados o etiquetas…"
          aria-label="Buscar en Trazena"
          [ngModel]="query()"
          (ngModelChange)="onQuery($event)"
          autofocus
        />
        @if (query().trim()) {
          <button type="button" class="qs-clear" aria-label="Limpiar búsqueda" (click)="onQuery('')">
            ×
          </button>
        }
        <button type="button" class="qs-explorer-link" (click)="openExplorer()">
          Explorador →
        </button>
      </div>

      <!-- Contextual scope bar -->
      <div class="qs-scope-row" role="group" aria-label="Alcance de búsqueda">
        <div class="scope-pills">
          <button
            type="button"
            class="scope-pill"
            [class.active]="scopeMode() === 'all'"
            (click)="setScope('all')"
          >
            Todo
          </button>
          @if (activeOrg(); as org) {
            <button
              type="button"
              class="scope-pill"
              [class.active]="scopeMode() === 'org'"
              (click)="setScope('org')"
            >
              {{ org.name }}
            </button>
          }
          @if (activeWs(); as ws) {
            <button
              type="button"
              class="scope-pill"
              [class.active]="scopeMode() === 'workspace'"
              (click)="setScope('workspace')"
            >
              {{ ws.name }}
            </button>
          }
        </div>
        <span class="qs-count">
          @if (search.indexStatus() === 'indexing') {
            Indexando…
          } @else {
            {{ results().length }} resultado(s)
          }
        </span>
      </div>

      @if (!query().trim() && search.recentQueries().length > 0) {
        <div class="qs-recent-queries">
          <span>Recientes:</span>
          @for (rq of search.recentQueries(); track rq) {
            <button type="button" class="rq-chip" (click)="onQuery(rq)">{{ rq }}</button>
          }
        </div>
      }

      <div class="qs-results" role="listbox" aria-label="Resultados de búsqueda">
        @for (item of results(); track item.page.id; let idx = $index) {
          <button
            type="button"
            class="qs-item"
            role="option"
            [attr.aria-selected]="idx === activeIndex()"
            [class.active]="idx === activeIndex()"
            (mouseenter)="activeIndex.set(idx)"
            (click)="selectItem(item)"
          >
            <div class="qs-item-top">
              <strong>{{ item.page.title }}</strong>
              <span class="qs-loc">{{ item.organization.name }} › {{ item.workspace.name }}</span>
            </div>
            @if (item.matchedHeading) {
              <div class="qs-heading-match">§ {{ item.matchedHeading }}</div>
            }
            @if (item.snippetHtml) {
              <div class="qs-snippet" [innerHTML]="item.snippetHtml"></div>
            }
          </button>
        } @empty {
          <div class="qs-empty">
            @if (query().trim()) {
              Sin coincidencias para "{{ query() }}" en este alcance.
            } @else {
              Escribe para buscar por título, texto, encabezados o fragmentos de código.
            }
          </div>
        }
      </div>

      <div class="qs-foot">
        <span class="hide-mobile">↑↓ Navegar · Enter Abrir · Esc Cerrar</span>
        <span>{{ search.indexedCount() }} docs · Local offline</span>
        <button
          type="button"
          class="qs-rebuild"
          title="Reconstruir índice local de búsqueda"
          (click)="rebuildLocalIndex()"
        >
          Reconstruir índice
        </button>
      </div>
    </div>
  `,
  styles: `
    .qs-box { display: flex; flex-direction: column; gap: 0.6rem; color: var(--trz-text); }
    .qs-input-row {
      display: flex; align-items: center; gap: 0.5rem;
      padding: 0.48rem 0.65rem; border: 1px solid var(--trz-border-strong);
      border-radius: var(--trz-radius-sm); background: var(--trz-bg);
      input {
        flex: 1; min-width: 0; border: 0; outline: none; background: transparent;
        color: var(--trz-text); font: inherit; font-size: 0.93rem;
      }
      &:focus-within {
        border-color: var(--trz-accent);
        box-shadow: 0 0 0 3px var(--trz-accent-soft);
      }
    }
    .qs-clear {
      appearance: none; border: 0; background: transparent; color: var(--trz-text-subtle);
      width: 24px; height: 24px; border-radius: 4px; cursor: pointer; font-size: 1rem;
      display: grid; place-items: center;
      &:hover { background: var(--trz-bg-hover); color: var(--trz-text); }
    }
    .qs-explorer-link {
      appearance: none; border: 0; background: transparent; color: var(--trz-accent);
      font: inherit; font-size: 0.76rem; font-weight: 500; cursor: pointer; white-space: nowrap;
      &:hover { text-decoration: underline; }
    }
    .qs-scope-row {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.4rem;
    }
    .scope-pills { display: flex; flex-wrap: wrap; gap: 0.25rem; }
    .scope-pill {
      appearance: none; border: 1px solid var(--trz-border); background: var(--trz-bg-subtle);
      color: var(--trz-text-muted); border-radius: 999px; padding: 0.16rem 0.55rem;
      font: inherit; font-size: 0.73rem; cursor: pointer;
      &:hover { color: var(--trz-text); border-color: var(--trz-border-strong); }
      &.active {
        background: var(--trz-accent-soft); border-color: var(--trz-accent);
        color: var(--trz-accent); font-weight: 600;
      }
    }
    .qs-count { font-size: 0.72rem; color: var(--trz-text-subtle); font-variant-numeric: tabular-nums; }
    .qs-recent-queries {
      display: flex; flex-wrap: wrap; align-items: center; gap: 0.35rem; font-size: 0.75rem; color: var(--trz-text-subtle);
    }
    .rq-chip {
      appearance: none; border: 1px solid var(--trz-border); background: var(--trz-bg-subtle);
      color: var(--trz-text-muted); border-radius: 999px; padding: 0.12rem 0.55rem; font: inherit; cursor: pointer;
      &:hover { background: var(--trz-bg-hover); color: var(--trz-text); }
    }
    .qs-results {
      max-height: min(54dvh, 380px); overflow-y: auto; display: flex; flex-direction: column; gap: 0.22rem;
    }
    .qs-item {
      appearance: none; border: 0; text-align: left; width: 100%; cursor: pointer;
      padding: 0.58rem 0.7rem; border-radius: var(--trz-radius-sm); background: transparent; color: var(--trz-text);
      display: flex; flex-direction: column; gap: 0.18rem;
      &.active, &:hover { background: var(--trz-bg-hover); }
    }
    .qs-item-top {
      display: flex; justify-content: space-between; align-items: baseline; gap: 0.6rem;
      strong { font-size: 0.89rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    }
    .qs-loc { font-size: 0.73rem; color: var(--trz-text-subtle); white-space: nowrap; flex-shrink: 0; }
    .qs-heading-match {
      font-size: 0.74rem; color: var(--trz-accent); font-weight: 500;
    }
    .qs-snippet {
      font-size: 0.78rem; color: var(--trz-text-muted); line-height: 1.42;
      word-break: break-word;
      :global(mark) { background: var(--trz-accent-soft); color: var(--trz-accent); padding: 0 2px; border-radius: 2px; font-weight: 600; }
    }
    .qs-empty { padding: 1.5rem 1rem; text-align: center; font-size: 0.84rem; color: var(--trz-text-subtle); }
    .qs-foot {
      display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 0.5rem;
      font-size: 0.72rem; color: var(--trz-text-subtle);
      padding-top: 0.45rem; border-top: 1px solid var(--trz-border);
    }
    .qs-rebuild {
      appearance: none; border: 0; background: transparent; color: var(--trz-text-subtle);
      font: inherit; cursor: pointer; padding: 0;
      &:hover { color: var(--trz-accent); text-decoration: underline; }
    }
    @media (max-width: 640px) {
      .hide-mobile { display: none; }
      .qs-item { padding: 0.65rem 0.6rem; }
      .qs-item-top { flex-direction: column; gap: 0.1rem; }
    }
  `,
})
export class QuickSearchDialogComponent implements OnInit {
  protected readonly search = inject(SearchEngineService);
  private readonly store = inject(KnowledgeStore);
  private readonly router = inject(Router);
  private readonly ref = inject<AtralumeDialogRef<void>>(AtralumeDialogRef);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly query = signal('');
  protected readonly scopeMode = signal<ScopeMode>('all');
  protected readonly results = signal<EnrichedSearchResult[]>([]);
  protected readonly activeIndex = signal(0);

  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private searchSeq = 0;

  protected readonly activeOrg = computed(() => {
    const match = this.router.url.match(/^\/o\/([^/?#]+)/);
    if (!match) return null;
    const slug = decodeURIComponent(match[1]);
    return this.store.organizations().find((o) => o.slug === slug && o.status !== 'deleted') ?? null;
  });

  protected readonly activeWs = computed(() => {
    const org = this.activeOrg();
    if (!org) return null;
    const match = this.router.url.match(/^\/o\/[^/?#]+\/([^/?#]+)/);
    if (!match) return null;
    const wsSlug = decodeURIComponent(match[1]);
    return (
      this.store
        .workspaces()
        .find((w) => w.organizationId === org.id && w.slug === wsSlug && w.status !== 'deleted') ??
      null
    );
  });

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.debounceTimer) clearTimeout(this.debounceTimer);
    });
  }

  async ngOnInit(): Promise<void> {
    await this.runSearchNow('', 10);
  }

  protected onQuery(value: string): void {
    this.query.set(value);
    this.activeIndex.set(0);
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(() => {
      void this.runSearchNow(value, 18);
    }, 100);
  }

  protected setScope(mode: ScopeMode): void {
    if (this.scopeMode() === mode) return;
    this.scopeMode.set(mode);
    this.activeIndex.set(0);
    void this.runSearchNow(this.query(), 18);
  }

  protected async rebuildLocalIndex(): Promise<void> {
    await this.search.rebuildIndex();
    await this.runSearchNow(this.query(), 18);
  }

  private currentScope(): QuickSearchScope | undefined {
    const mode = this.scopeMode();
    if (mode === 'org' && this.activeOrg()) {
      return { organizationId: this.activeOrg()!.id };
    }
    if (mode === 'workspace' && this.activeWs()) {
      return {
        organizationId: this.activeOrg()?.id ?? null,
        workspaceId: this.activeWs()!.id,
      };
    }
    return undefined;
  }

  private async runSearchNow(q: string, limit: number): Promise<void> {
    const seq = ++this.searchSeq;
    const hits = await this.search.quickSearch(q, limit, this.currentScope());
    if (seq !== this.searchSeq) return; // Discard stale results
    this.results.set(hits);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const items = this.results();
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.activeIndex.update((i) => Math.min(Math.max(0, items.length - 1), i + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.activeIndex.update((i) => Math.max(0, i - 1));
    } else if (event.key === 'Enter' && items[this.activeIndex()]) {
      event.preventDefault();
      void this.selectItem(items[this.activeIndex()]);
    } else if (event.key === 'Escape') {
      this.ref.close();
    }
  }

  protected async selectItem(item: EnrichedSearchResult): Promise<void> {
    const q = this.query().trim();
    if (q) this.search.recordQuery(q);
    this.ref.close();
    const queryParams: Record<string, string> = {};
    if (item.matchedHeading) queryParams['h'] = item.matchedHeading;
    if (q) queryParams['q'] = q;
    await this.router.navigate([item.canonicalPath], {
      queryParams: Object.keys(queryParams).length > 0 ? queryParams : undefined,
    });
  }

  protected async openExplorer(): Promise<void> {
    const q = this.query().trim();
    this.ref.close();
    await this.router.navigate(['/explore'], q ? { queryParams: { q } } : undefined);
  }
}
